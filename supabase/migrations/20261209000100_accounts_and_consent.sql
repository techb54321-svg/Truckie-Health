-- ============================================================================
-- Truckie Health database, part 1: accounts, roles, consent and access codes
-- ============================================================================
-- In plain words, this file sets up:
--
--   1. A safe starting point. On Supabase every new table is open to the app by
--      default. We turn that off, so a table is closed until we open it on purpose.
--   2. profiles      a display name and language for each account. Not health data.
--   3. user_roles    what an account is allowed to be (driver, coach and so on).
--                    Signing up gives NO role. A role only arrives through an access
--                    code. With no role, the health tables refuse everything.
--   4. consents      a permanent record of every "I agree" and "I no longer agree".
--                    Rows are only ever added, never changed or removed, so we can
--                    always show what a driver agreed to and when.
--   5. access codes  the code a driver types after signing up. Only a scrambled
--                    copy (a hash) of each code is stored.
--
-- The rule for every table in this database: row level security is ON and FORCED,
-- people who are not signed in can do nothing, and signed-in people can only touch
-- their own rows. The tests in tests/db prove this.

-- ----------------------------------------------------------------------------
-- 1. Closed by default
-- ----------------------------------------------------------------------------
-- From now on, anything this role creates in "public" starts closed to the app.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;

-- A private area for helper code. The app's web address (API) only shows "public",
-- so nothing in here can be called from the internet.
create schema private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- Keeps "last changed" honest: the database sets it, whatever the phone sends.
-- It also stops the "first created" time being changed later.
create function private.touch_row()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' then
    new.created_at := old.created_at;
  end if;
  return new;
end
$$;
revoke all on function private.touch_row() from public;

-- For permanent records: refuses every change and every removal.
-- The one exception is deleting the whole account, which removes the account's rows
-- through the database's built-in cascade (that arrives one level deeper than a
-- direct command, which is how it is recognised here).
create function private.forbid_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and pg_trigger_depth() > 1 then
    return old;
  end if;
  raise exception 'Rows in "%" are a permanent record. They cannot be changed or removed.', tg_table_name
    using errcode = '42501';
end
$$;
revoke all on function private.forbid_change() from public;

-- ----------------------------------------------------------------------------
-- 2. profiles (not health data)
-- ----------------------------------------------------------------------------
create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 40),
  locale text not null default 'en-AU' check (locale ~ '^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8}){0,2}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_touch before insert or update on public.profiles
  for each row execute function private.touch_row();

alter table public.profiles enable row level security;
alter table public.profiles force row level security;
revoke all on table public.profiles from public, anon, authenticated;
grant select, insert, update on table public.profiles to authenticated;
grant all on table public.profiles to service_role;

create policy "profiles: read own" on public.profiles
  for select to authenticated using (user_id = (select auth.uid()));
create policy "profiles: add own" on public.profiles
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "profiles: change own" on public.profiles
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- When someone signs up, give them a profile row straight away.
-- Written so that it can never stop a sign-up from working: if the profile row cannot
-- be made for any reason, the sign-up still goes through and the app adds the row later.
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  begin
    v_name := coalesce(new.raw_user_meta_data ->> 'display_name', '');
    v_name := regexp_replace(v_name, '[[:cntrl:]]', '', 'g');
    v_name := left(btrim(v_name), 40);
    insert into public.profiles (user_id, display_name)
    values (new.id, v_name)
    on conflict (user_id) do nothing;
  exception
    when others then
      raise warning 'Truckie Health: no profile row was made for a new account (%)', sqlerrm;
  end;
  return new;
end
$$;
revoke all on function private.handle_new_user() from public;

create trigger truckie_on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ----------------------------------------------------------------------------
-- 3. user_roles
-- ----------------------------------------------------------------------------
create table public.user_roles (
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('driver', 'supporter', 'coach', 'fleet_admin', 'admin')),
  granted_at timestamptz not null default now(),
  primary key (user_id, role)
);

alter table public.user_roles enable row level security;
alter table public.user_roles force row level security;
revoke all on table public.user_roles from public, anon, authenticated;
-- People can see their own roles. Nobody can give themselves a role:
-- roles are only written by the access-code function further down.
grant select on table public.user_roles to authenticated;
grant all on table public.user_roles to service_role;

create policy "user_roles: read own" on public.user_roles
  for select to authenticated using (user_id = (select auth.uid()));

-- ----------------------------------------------------------------------------
-- 4. consents (a permanent, add-only record)
-- ----------------------------------------------------------------------------
create table public.consents (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (
    kind in (
      'core',            -- store my health information so the app can work
      'coach_activity',  -- my human coach can see my check-ins, tasks, habits and streaks
      'coach_body',      -- my human coach can see my body check numbers
      'ai_basic',        -- use the AI coach (typed message, shift type, time of day)
      'ai_activity',     -- the AI coach is also told my program, streak and recent check-ins
      'ai_body',         -- the AI coach is also told my latest body check numbers
      'fleet_link',      -- count me in my company's group totals (never by name)
      'social_feed',     -- take part in the social feed
      'leaderboard'      -- show me on challenge leaderboards
    )
  ),
  granted boolean not null,
  -- Which wording the driver saw when they chose.
  wording_version text not null check (char_length(wording_version) between 1 and 40),
  -- When the database recorded the choice. Set by the database, always moving forward,
  -- so a phone with a wrong clock can never make an old "yes" outrank a newer "no".
  created_at timestamptz not null default now(),
  -- When the phone says the driver made the choice (may be earlier if they were offline).
  client_created_at timestamptz
);

create index consents_latest_idx on public.consents (user_id, kind, created_at desc);

create function private.consents_before_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_latest timestamptz;
begin
  new.client_created_at := new.created_at;
  select max(c.created_at) into v_latest from public.consents c where c.user_id = new.user_id;
  new.created_at := greatest(clock_timestamp(), coalesce(v_latest, '-infinity'::timestamptz) + interval '1 microsecond');
  return new;
end
$$;
revoke all on function private.consents_before_insert() from public;

create trigger consents_before_insert before insert on public.consents
  for each row execute function private.consents_before_insert();
create trigger consents_permanent before update or delete on public.consents
  for each row execute function private.forbid_change();
create trigger consents_permanent_truncate before truncate on public.consents
  for each statement execute function private.forbid_change();

alter table public.consents enable row level security;
alter table public.consents force row level security;
revoke all on table public.consents from public, anon, authenticated;
-- Add and read only. There is deliberately no way to change or delete a consent row.
grant select, insert on table public.consents to authenticated;
grant all on table public.consents to service_role;

create policy "consents: read own" on public.consents
  for select to authenticated using (user_id = (select auth.uid()));
create policy "consents: add own" on public.consents
  for insert to authenticated with check (user_id = (select auth.uid()));

-- ----------------------------------------------------------------------------
-- Helper questions the row locks ask
-- ----------------------------------------------------------------------------
-- "Does the signed-in person have this role?"
create function private.has_role(p_role text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles r
    where r.user_id = (select auth.uid()) and r.role = p_role
  )
$$;

-- "Is this consent switched on right now?"  The newest row for that kind decides.
create function private.has_consent(p_kind text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select c.granted from public.consents c
      where c.user_id = (select auth.uid()) and c.kind = p_kind
      order by c.created_at desc, c.id desc
      limit 1
    ),
    false
  )
$$;

-- "May the signed-in person save health information?"
-- Only a driver who currently agrees to the core health-data consent.
create function private.can_write_health()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_role('driver') and private.has_consent('core')
$$;

revoke all on function private.has_role(text) from public;
revoke all on function private.has_consent(text) from public;
revoke all on function private.can_write_health() from public;
grant execute on function private.has_role(text) to authenticated, service_role;
grant execute on function private.has_consent(text) to authenticated, service_role;
grant execute on function private.can_write_health() to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 5. Access codes (no access from the app at all; only through the functions below)
-- ----------------------------------------------------------------------------
create table public.access_codes (
  id uuid primary key default gen_random_uuid(),
  -- A scrambled copy (SHA-256) of the code in lower case. The code itself is never stored.
  code_hash text not null unique check (code_hash ~ '^[0-9a-f]{64}$'),
  kind text not null check (kind in ('driver')),
  label text not null default '' check (char_length(label) <= 80),
  max_uses integer not null check (max_uses > 0),
  uses integer not null default 0 check (uses >= 0),
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.access_code_redemptions (
  code_id uuid not null references public.access_codes (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  redeemed_at timestamptz not null default now(),
  primary key (code_id, user_id)
);
create index access_code_redemptions_user_idx on public.access_code_redemptions (user_id);

-- Wrong guesses, so guessing can be slowed down.
create table public.access_code_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  attempted_at timestamptz not null default now()
);
create index access_code_attempts_user_idx on public.access_code_attempts (user_id, attempted_at);

alter table public.access_codes enable row level security;
alter table public.access_codes force row level security;
alter table public.access_code_redemptions enable row level security;
alter table public.access_code_redemptions force row level security;
alter table public.access_code_attempts enable row level security;
alter table public.access_code_attempts force row level security;
-- No grants and no policies for the app: these three tables are invisible to it.
revoke all on table public.access_codes from public, anon, authenticated;
revoke all on table public.access_code_redemptions from public, anon, authenticated;
revoke all on table public.access_code_attempts from public, anon, authenticated;
revoke all on sequence public.access_code_attempts_id_seq from public, anon, authenticated, service_role;
grant all on table public.access_codes to service_role;
grant all on table public.access_code_redemptions to service_role;
grant all on table public.access_code_attempts to service_role;

create function private.hash_access_code(p_code text)
returns text
language sql
immutable
set search_path = ''
as $$
  select encode(sha256(convert_to(lower(btrim(p_code)), 'UTF8')), 'hex')
$$;
revoke all on function private.hash_access_code(text) from public;

-- A signed-in person types an access code. If it is good they become a driver.
-- The answer never says WHY a code failed. After 5 wrong tries in an hour,
-- every try is refused for a while (even a correct one), to slow down guessing.
create function public.redeem_access_code(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_code public.access_codes%rowtype;
  v_wrong_tries integer;
begin
  if v_uid is null then
    raise exception 'You need to be signed in.' using errcode = '28000';
  end if;

  -- One try at a time per person, so sending many guesses at the same moment
  -- cannot get around the limit below.
  perform pg_advisory_xact_lock(hashtextextended('truckie.access_code.' || v_uid::text, 0));

  delete from public.access_code_attempts
  where user_id = v_uid and attempted_at < now() - interval '1 day';

  select count(*) into v_wrong_tries
  from public.access_code_attempts
  where user_id = v_uid and attempted_at > now() - interval '1 hour';
  if v_wrong_tries >= 5 then
    return jsonb_build_object('ok', false, 'reason', 'too_many_attempts');
  end if;

  select * into v_code
  from public.access_codes
  where code_hash = private.hash_access_code(coalesce(p_code, ''))
  for update;

  if found and exists (
    select 1 from public.access_code_redemptions r
    where r.code_id = v_code.id and r.user_id = v_uid
  ) then
    -- Same person, same code again: nothing more to do.
    insert into public.user_roles (user_id, role) values (v_uid, v_code.kind)
    on conflict (user_id, role) do nothing;
    return jsonb_build_object('ok', true, 'role', v_code.kind);
  end if;

  if not found
     or (v_code.expires_at is not null and v_code.expires_at <= now())
     or v_code.uses >= v_code.max_uses then
    insert into public.access_code_attempts (user_id) values (v_uid);
    return jsonb_build_object('ok', false);
  end if;

  insert into public.access_code_redemptions (code_id, user_id) values (v_code.id, v_uid);
  update public.access_codes set uses = uses + 1 where id = v_code.id;
  insert into public.user_roles (user_id, role) values (v_uid, v_code.kind)
  on conflict (user_id, role) do nothing;
  return jsonb_build_object('ok', true, 'role', v_code.kind);
end
$$;
revoke all on function public.redeem_access_code(text) from public, anon, authenticated, service_role;
grant execute on function public.redeem_access_code(text) to authenticated;

-- Creates or updates an access code. Server only (the setup workflow calls this with the
-- secret service key), so the plain code never has to be written in the public repository.
create function public.admin_upsert_access_code(
  p_code text,
  p_kind text,
  p_label text,
  p_max_uses integer,
  p_expires_at timestamptz
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_code is null or char_length(btrim(p_code)) < 8 then
    raise exception 'An access code needs at least 8 characters.' using errcode = '22023';
  end if;
  insert into public.access_codes (code_hash, kind, label, max_uses, expires_at)
  values (private.hash_access_code(p_code), p_kind, coalesce(p_label, ''), p_max_uses, p_expires_at)
  on conflict (code_hash) do update
    set kind = excluded.kind,
        label = excluded.label,
        max_uses = excluded.max_uses,
        expires_at = excluded.expires_at
  returning id into v_id;
  return v_id;
end
$$;
revoke all on function public.admin_upsert_access_code(text, text, text, integer, timestamptz) from public, anon, authenticated;
grant execute on function public.admin_upsert_access_code(text, text, text, integer, timestamptz) to service_role;

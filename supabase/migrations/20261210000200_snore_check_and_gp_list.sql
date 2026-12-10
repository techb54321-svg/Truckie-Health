-- ============================================================================
-- Truckie Health database, part 6: the snore check and the GP list
-- ============================================================================
-- In plain words, two more things a driver can record in the app:
--
--   snore_checks   the result of the snore check (a few yes-or-no questions about
--                  snoring and tiredness). Only the result is kept: "none", "signs"
--                  or "drowsy". The answers themselves are never stored: there is no
--                  column for them.
--   follow_ups     the driver's own GP list: one line for each thing the app has
--                  suggested a GP visit about, and whether they have booked or been.
--                  It holds no reading and no result, only the topic and the dates.
--
-- Both get exactly the same lock as every other health table (see part 2):
--   * READ:    only your own rows. Always allowed, even after you withdraw consent.
--   * ADD or CHANGE: only your own rows, and only if you are a driver AND you
--              currently agree to the core health-data consent.
--   * DELETE:  only your own rows. Always allowed.
--   * Not signed in: nothing at all.
-- Employers and coaches have no access here.
--
-- Points: doing the snore check earns points once a year, for taking part. The code
-- never reads the result. Nothing on the GP list earns points: seeing a GP is not a game.

create table public.snore_checks (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  local_date date not null check (local_date >= date '2024-01-01' and local_date < date '2100-01-01'),
  -- Only the result is kept. The app works it out on the phone and never sends the answers.
  outcome text not null check (outcome in ('none', 'signs', 'drowsy')),
  -- Which version of the questions was used.
  content_version text not null check (char_length(content_version) between 1 and 40),
  -- When a driver deletes a result the app blanks it and sets this flag,
  -- so other devices learn that it is gone.
  deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.follow_ups (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  -- What the GP visit would be about. No number and no result is kept here.
  topic text not null check (topic in ('bp', 'waist', 'weight', 'sleep', 'diabetes', 'snore')),
  -- The day the app first suggested a GP visit about this.
  raised_on date not null check (raised_on >= date '2024-01-01' and raised_on < date '2100-01-01'),
  -- open = suggested; booked and seen = what the driver told us; dropped = "stop reminding me".
  status text not null check (status in ('open', 'booked', 'seen', 'dropped')),
  -- The day the status last changed.
  status_on date not null check (status_on >= date '2024-01-01' and status_on < date '2100-01-01'),
  -- The reminder stays hidden until this day. Empty means "no wait".
  remind_on date check (remind_on is null or (remind_on >= date '2024-01-01' and remind_on < date '2100-01-01')),
  deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- The same housekeeping and the same lock as every other health table
-- ----------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['snore_checks', 'follow_ups']
  loop
    execute format(
      'create trigger %I before insert or update on public.%I for each row execute function private.touch_row()',
      t || '_touch', t);
    execute format('create index %I on public.%I (user_id, updated_at)', t || '_sync_idx', t);

    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);

    execute format('revoke all on table public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
    execute format('grant all on table public.%I to service_role', t);

    execute format(
      'create policy %I on public.%I for select to authenticated using (user_id = (select auth.uid()))',
      t || ': read own', t);
    execute format(
      'create policy %I on public.%I for insert to authenticated
         with check (user_id = (select auth.uid()) and (select private.can_write_health()))',
      t || ': add own, with consent', t);
    execute format(
      'create policy %I on public.%I for update to authenticated
         using (user_id = (select auth.uid()))
         with check (user_id = (select auth.uid()) and (select private.can_write_health()))',
      t || ': change own, with consent', t);
    execute format(
      'create policy %I on public.%I for delete to authenticated using (user_id = (select auth.uid()))',
      t || ': delete own', t);
  end loop;
end
$$;

-- ----------------------------------------------------------------------------
-- Points for doing the snore check (once a year, for taking part)
-- ----------------------------------------------------------------------------

-- The ledger learns one new kind of award. Nothing already in the ledger changes.
alter table public.points_ledger drop constraint points_ledger_kind_check;
alter table public.points_ledger add constraint points_ledger_kind_check check (
  kind in ('checkin', 'checkin_all', 'task', 'routine', 'habit', 'body', 'ausdrisk', 'snore_check', 'streak')
);

-- The snore check done: once per year. Reads the date only. It never reads what the check found.
create function private.points_on_snore_check()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rules jsonb := private.points_rules();
begin
  if new.deleted then
    return null;
  end if;
  perform private.lock_points(new.user_id);
  perform private.award(
    new.user_id, 'snore_check:' || to_char(new.local_date, 'YYYY'), 'snore_check',
    (v_rules #>> '{awards,snoreCheck}')::integer, new.local_date
  );
  return null;
end
$$;

revoke all on function private.points_on_snore_check() from public;

create trigger snore_checks_points after insert or update on public.snore_checks
  for each row execute function private.points_on_snore_check();

-- ----------------------------------------------------------------------------
-- "Download my data" now includes the two new tables
-- ----------------------------------------------------------------------------
-- Same function as before with two more lists. It still runs with the caller's own
-- rights, so the row locks apply: it cannot return another person's rows.
create or replace function public.export_my_data()
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'You need to be signed in.' using errcode = '28000';
  end if;
  return jsonb_build_object(
    'exported_at', now(),
    'profiles', (
      select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.profiles t where t.user_id = v_uid),
    'user_roles', (
      select coalesce(jsonb_agg(to_jsonb(t) order by t.granted_at, t.role), '[]'::jsonb)
      from public.user_roles t where t.user_id = v_uid),
    'consents', (
      select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at, t.id), '[]'::jsonb)
      from public.consents t where t.user_id = v_uid),
    'driver_settings', (
      select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.driver_settings t where t.user_id = v_uid),
    'shift_days', (
      select coalesce(jsonb_agg(to_jsonb(t) order by t.local_date), '[]'::jsonb)
      from public.shift_days t where t.user_id = v_uid),
    'checkins', (
      select coalesce(jsonb_agg(to_jsonb(t) order by t.local_date, t.area), '[]'::jsonb)
      from public.checkins t where t.user_id = v_uid),
    'task_done', (
      select coalesce(jsonb_agg(to_jsonb(t) order by t.local_date, t.slot), '[]'::jsonb)
      from public.task_done t where t.user_id = v_uid),
    'routine_done', (
      select coalesce(jsonb_agg(to_jsonb(t) order by t.local_date, t.created_at, t.id), '[]'::jsonb)
      from public.routine_done t where t.user_id = v_uid),
    'habits', (
      select coalesce(jsonb_agg(to_jsonb(t) order by t.habit_key), '[]'::jsonb)
      from public.habits t where t.user_id = v_uid),
    'habit_logs', (
      select coalesce(jsonb_agg(to_jsonb(t) order by t.local_date, t.habit_key), '[]'::jsonb)
      from public.habit_logs t where t.user_id = v_uid),
    'body_entries', (
      select coalesce(jsonb_agg(to_jsonb(t) order by t.taken_at, t.id), '[]'::jsonb)
      from public.body_entries t where t.user_id = v_uid),
    'ausdrisk_results', (
      select coalesce(jsonb_agg(to_jsonb(t) order by t.local_date, t.id), '[]'::jsonb)
      from public.ausdrisk_results t where t.user_id = v_uid),
    'snore_checks', (
      select coalesce(jsonb_agg(to_jsonb(t) order by t.local_date, t.id), '[]'::jsonb)
      from public.snore_checks t where t.user_id = v_uid),
    'follow_ups', (
      select coalesce(jsonb_agg(to_jsonb(t) order by t.raised_on, t.id), '[]'::jsonb)
      from public.follow_ups t where t.user_id = v_uid),
    'points_ledger', (
      select coalesce(jsonb_agg(to_jsonb(t) order by t.local_date, t.award_key), '[]'::jsonb)
      from public.points_ledger t where t.user_id = v_uid),
    'coach_messages', (
      select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at, t.id), '[]'::jsonb)
      from public.coach_messages t where t.driver_id = v_uid),
    'ai_messages', (
      select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at, t.id), '[]'::jsonb)
      from public.ai_messages t where t.user_id = v_uid)
  ) || private.export_my_server_rows();
end
$$;
revoke all on function public.export_my_data() from public, anon, authenticated, service_role;
grant execute on function public.export_my_data() to authenticated;

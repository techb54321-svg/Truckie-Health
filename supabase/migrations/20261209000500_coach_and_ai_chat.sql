-- ============================================================================
-- Truckie Health database, part 4: coach chat and AI coach chat
-- ============================================================================
-- In plain words:
--
--   coach_messages  the chat between a driver and their human coach. Each driver has
--                   one thread. In Phase 1 only the driver side exists: a driver can
--                   read their own thread, send messages as themselves, and mark a
--                   coach's message as read. Nobody else can see a thread. (Coaches get
--                   access in Phase 2, and only for drivers who agreed to share.)
--
--   ai_messages     the chat with the AI coach. A driver can read and delete their own
--                   AI chat. Only our own server function can add messages, because it
--                   is the server that checks the safety rules before anything is saved.
--
--   ai_usage        a simple counter of AI messages per driver per day, so one account
--                   cannot run up a large bill. The app cannot see or touch it.
--
--   my_ai_coach_settings   a question the AI coach's server function asks before it does
--                   anything: "who is signed in, and what have they agreed the AI coach
--                   may be told?" It only ever answers about the person asking.

create table public.coach_messages (
  id uuid primary key,
  -- Whose thread this is.
  driver_id uuid not null references auth.users (id) on delete cascade,
  sender text not null check (sender in ('driver', 'coach')),
  -- Who wrote it. Becomes empty if a coach's account is later removed.
  sender_id uuid references auth.users (id) on delete set null,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  read_at timestamptz
);

create index coach_messages_sync_idx on public.coach_messages (driver_id, updated_at);
-- For showing a thread in order.
create index coach_messages_thread_idx on public.coach_messages (driver_id, created_at);
-- Keeps "delete my account" quick: the database can find what a person wrote straight away.
create index coach_messages_sender_idx on public.coach_messages (sender_id);

-- The database, not the phone, decides when a message was sent, and a new message
-- always starts as unread. Each message from the app is stamped later than everything
-- already in the thread, so messages sent together (for example when a phone comes back
-- into signal) keep the order they were written in. (Our own server code may set these
-- itself, for example to load made-up demo conversations.)
create function private.coach_messages_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_latest timestamptz;
begin
  if tg_op = 'INSERT' then
    if current_user in ('authenticated', 'anon') then
      select max(m.created_at) into v_latest from public.coach_messages m where m.driver_id = new.driver_id;
      new.created_at := greatest(clock_timestamp(), coalesce(v_latest, '-infinity'::timestamptz) + interval '1 microsecond');
      new.read_at := null;
    end if;
  else
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end
$$;
revoke all on function private.coach_messages_before_write() from public;

create trigger coach_messages_before_write before insert or update on public.coach_messages
  for each row execute function private.coach_messages_before_write();

alter table public.coach_messages enable row level security;
alter table public.coach_messages force row level security;
revoke all on table public.coach_messages from public, anon, authenticated;
grant select, insert on table public.coach_messages to authenticated;
-- The only thing the app may change on an existing message is "read at".
grant update (read_at) on table public.coach_messages to authenticated;
grant all on table public.coach_messages to service_role;

create policy "coach_messages: driver reads own thread" on public.coach_messages
  for select to authenticated using (driver_id = (select auth.uid()));
create policy "coach_messages: driver sends as self, with consent" on public.coach_messages
  for insert to authenticated
  with check (
    driver_id = (select auth.uid())
    and sender = 'driver'
    and sender_id = (select auth.uid())
    and (select private.can_write_health())
  );
create policy "coach_messages: driver marks coach message read" on public.coach_messages
  for update to authenticated
  using (driver_id = (select auth.uid()) and sender = 'coach')
  with check (driver_id = (select auth.uid()) and sender = 'coach');

-- ----------------------------------------------------------------------------
-- AI coach chat
-- ----------------------------------------------------------------------------
create table public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  -- 'user' = what the driver typed, 'assistant' = the AI's reply,
  -- 'safety' = a fixed safety card shown instead of an AI reply.
  role text not null check (role in ('user', 'assistant', 'safety')),
  body text not null check (char_length(body) <= 4000),
  -- Why a safety card was shown, if it was.
  flag text check (flag in ('emergency', 'mental_health', 'medicine', 'refused')),
  created_at timestamptz not null default now()
);

create index ai_messages_sync_idx on public.ai_messages (user_id, created_at);

-- Every new message is stamped later than everything already in that person's chat,
-- so a question and its answer always stay in the order they were saved.
create function private.ai_messages_before_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_latest timestamptz;
begin
  select max(m.created_at) into v_latest from public.ai_messages m where m.user_id = new.user_id;
  if v_latest is not null and new.created_at <= v_latest then
    new.created_at := v_latest + interval '1 microsecond';
  end if;
  return new;
end
$$;
revoke all on function private.ai_messages_before_insert() from public;

create trigger ai_messages_before_insert before insert on public.ai_messages
  for each row execute function private.ai_messages_before_insert();

alter table public.ai_messages enable row level security;
alter table public.ai_messages force row level security;
revoke all on table public.ai_messages from public, anon, authenticated;
-- Read and delete only. Adding is done by the server function with the service key.
grant select, delete on table public.ai_messages to authenticated;
grant all on table public.ai_messages to service_role;

create policy "ai_messages: read own" on public.ai_messages
  for select to authenticated using (user_id = (select auth.uid()));
create policy "ai_messages: delete own" on public.ai_messages
  for delete to authenticated using (user_id = (select auth.uid()));

create table public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  count integer not null default 0 check (count >= 0),
  primary key (user_id, day)
);

alter table public.ai_usage enable row level security;
alter table public.ai_usage force row level security;
-- No grants and no policies for the app: invisible to it.
revoke all on table public.ai_usage from public, anon, authenticated;
grant all on table public.ai_usage to service_role;

-- "May this driver send one more AI message today?" Counts the message and answers
-- in one step, so two requests at the same moment cannot both slip under the limit.
-- Server only.
create function public.ai_take_quota(p_user_id uuid, p_daily_limit integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if p_user_id is null or p_daily_limit is null or p_daily_limit < 0 then
    return false;
  end if;
  insert into public.ai_usage as u (user_id, day, count)
  values (p_user_id, (now() at time zone 'utc')::date, 1)
  on conflict (user_id, day) do update
    set count = least(u.count + 1, p_daily_limit + 1)
  returning u.count into v_count;
  return v_count <= p_daily_limit;
end
$$;
revoke all on function public.ai_take_quota(uuid, integer) from public, anon, authenticated;
grant execute on function public.ai_take_quota(uuid, integer) to service_role;

-- "Who is asking, and what have they agreed the AI coach may be told?"
-- The AI coach's server function asks this using the caller's own sign-in, so the answer
-- comes from the database itself, using the same consent rules as the row locks
-- (the newest "yes" or "no" for each choice decides). It answers only about the person asking.
--   allowed   a driver who currently agrees to the core consent AND has the AI coach switched on
--   activity  the driver also agreed to share program, streak and check-in counts with the AI coach
--   body      the driver also agreed to share their latest body check numbers with the AI coach
create function public.my_ai_coach_settings()
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'user_id', (select auth.uid()),
    'allowed', (select private.can_write_health()) and (select private.has_consent('ai_basic')),
    'activity', (select private.has_consent('ai_activity')),
    'body', (select private.has_consent('ai_body'))
  )
$$;
revoke all on function public.my_ai_coach_settings() from public, anon, authenticated, service_role;
grant execute on function public.my_ai_coach_settings() to authenticated;

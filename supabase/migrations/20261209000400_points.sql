-- ============================================================================
-- Truckie Health database, part 3: points, streaks and the points ledger
-- ============================================================================
-- In plain words:
--
--   points_ledger is the list of every award a driver has earned. Each award has a
--   unique label (for example "checkin:2026-03-12:eat"), so the same thing can never
--   be awarded twice. Drivers can read their own ledger and nothing else. Nobody can
--   change or remove a line: not the app, not a driver, not our own server code.
--   Only the database writes to it, by itself, when a driver records something.
--
--   THE RULE THAT MUST NEVER CHANGE: points are for TAKING PART, never for results.
--   The code below looks only at dates, areas, slots, labels and which measure was
--   recorded. It never reads a weight, a waist size, a blood pressure, a sleep amount,
--   an answer or a risk score. A test proves the awards are the same whatever the values.
--
--   The same rules also run on the phone (src/domain/points.ts) so points show straight
--   away with no signal. The database has the final say. A test compares the two.
--
--   Points are only given for days close to today (see "window" in the rules). Older
--   rows are still saved; they just earn nothing. Points stay once earned.

create table public.points_ledger (
  user_id uuid not null references auth.users (id) on delete cascade,
  award_key text not null check (char_length(award_key) between 1 and 120),
  kind text not null check (
    kind in ('checkin', 'checkin_all', 'task', 'routine', 'habit', 'body', 'ausdrisk', 'streak')
  ),
  points integer not null check (points > 0),
  local_date date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, award_key)
);

create index points_ledger_sync_idx on public.points_ledger (user_id, created_at);
create index points_ledger_day_idx on public.points_ledger (user_id, kind, local_date);

create trigger points_ledger_permanent before update or delete on public.points_ledger
  for each row execute function private.forbid_change();
create trigger points_ledger_permanent_truncate before truncate on public.points_ledger
  for each statement execute function private.forbid_change();

alter table public.points_ledger enable row level security;
alter table public.points_ledger force row level security;
revoke all on table public.points_ledger from public, anon, authenticated;
-- Read only for the app.
grant select on table public.points_ledger to authenticated;
grant all on table public.points_ledger to service_role;

create policy "points_ledger: read own" on public.points_ledger
  for select to authenticated using (user_id = (select auth.uid()));

-- ----------------------------------------------------------------------------
-- Building blocks
-- ----------------------------------------------------------------------------

-- One at a time per driver, so two phones saving at the same moment cannot confuse the counts.
create function private.lock_points(p_user_id uuid)
returns void
language sql
set search_path = ''
as $$
  select pg_advisory_xact_lock(hashtextextended('truckie.points.' || p_user_id::text, 0))
$$;

-- Adds one line to the ledger, unless that label was already awarded or the day is
-- outside the window. Returns true when a new line was written.
create function private.award(p_user_id uuid, p_key text, p_kind text, p_points integer, p_local_date date)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rules jsonb := private.points_rules();
  v_today date := (now() at time zone 'utc')::date;
  v_rows integer;
begin
  if p_local_date < v_today - (v_rules #>> '{window,maxDaysOld}')::integer
     or p_local_date > v_today + (v_rules #>> '{window,maxDaysAhead}')::integer then
    return false;
  end if;
  insert into public.points_ledger (user_id, award_key, kind, points, local_date)
  values (p_user_id, p_key, p_kind, p_points, p_local_date)
  on conflict (user_id, award_key) do nothing;
  get diagnostics v_rows = row_count;
  return v_rows > 0;
end
$$;

-- Streak bonuses. A day counts when the driver earned at least one check-in award.
-- Days are grouped into runs. One missed day is forgiven, as long as the last
-- forgiven day in that run was at least a week earlier. Two missed days in a row end
-- the run. Reaching 3, 7, 14 ... days in a run earns a bonus, once per run.
-- This mirrors streakRuns() and streakAwards() in src/domain/points.ts line for line.
create function private.settle_streaks(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rules jsonb := private.points_rules();
  v_forgiven_gap integer := (v_rules #>> '{streak,forgivenGapDays}')::integer;
  v_forgive_once integer := (v_rules #>> '{streak,forgiveOncePerDays}')::integer;
  v_date date;
  v_start date;
  v_last date;
  v_last_forgiven date;
  v_length integer := 0;
  v_missed integer;
  v_carries_on boolean;
  v_points integer;
begin
  for v_date in
    select distinct l.local_date
    from public.points_ledger l
    where l.user_id = p_user_id and l.kind = 'checkin'
    order by l.local_date
  loop
    if v_start is not null then
      v_missed := (v_date - v_last) - 1;
      v_carries_on := (v_missed = 0);
      if v_missed = v_forgiven_gap then
        if v_last_forgiven is null or ((v_last + 1) - v_last_forgiven) >= v_forgive_once then
          v_last_forgiven := v_last + 1;
          v_carries_on := true;
        end if;
      end if;
      if not v_carries_on then
        v_start := null;
      end if;
    end if;
    if v_start is null then
      v_start := v_date;
      v_length := 0;
      v_last_forgiven := null;
    end if;
    v_last := v_date;
    v_length := v_length + 1;

    select (m ->> 'points')::integer into v_points
    from jsonb_array_elements(v_rules #> '{streak,milestones}') as m
    where (m ->> 'days')::integer = v_length
    limit 1;
    if found then
      insert into public.points_ledger (user_id, award_key, kind, points, local_date)
      values (
        p_user_id,
        'streak:' || to_char(v_start, 'YYYY-MM-DD') || ':' || v_length,
        'streak',
        v_points,
        v_date
      )
      on conflict (user_id, award_key) do nothing;
    end if;
  end loop;
end
$$;

-- ----------------------------------------------------------------------------
-- What earns points (each of these runs by itself after a row is saved)
-- ----------------------------------------------------------------------------

-- Daily check-in: points per area, a bonus when all five areas are done that day,
-- and a look at the streak the first time the driver shows up that day.
create function private.points_on_checkin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rules jsonb := private.points_rules();
  v_day text := to_char(new.local_date, 'YYYY-MM-DD');
  v_first_of_day boolean;
  v_areas_done integer;
begin
  perform private.lock_points(new.user_id);

  select not exists (
    select 1 from public.points_ledger l
    where l.user_id = new.user_id and l.kind = 'checkin' and l.local_date = new.local_date
  ) into v_first_of_day;

  if not private.award(
    new.user_id, 'checkin:' || v_day || ':' || new.area, 'checkin',
    (v_rules #>> '{awards,checkin}')::integer, new.local_date
  ) then
    return null;
  end if;

  select count(*) into v_areas_done
  from public.points_ledger l
  where l.user_id = new.user_id
    and l.award_key in (
      'checkin:' || v_day || ':eat',
      'checkin:' || v_day || ':move',
      'checkin:' || v_day || ':sleep',
      'checkin:' || v_day || ':mind',
      'checkin:' || v_day || ':checkups'
    );
  if v_areas_done = 5 then
    perform private.award(
      new.user_id, 'checkin_all:' || v_day, 'checkin_all',
      (v_rules #>> '{awards,checkinAll}')::integer, new.local_date
    );
  end if;

  if v_first_of_day then
    perform private.settle_streaks(new.user_id);
  end if;
  return null;
end
$$;

-- One of the day's three tasks ticked.
create function private.points_on_task()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rules jsonb := private.points_rules();
begin
  if not new.done or new.slot < 1 or new.slot > (v_rules #>> '{caps,taskSlots}')::integer then
    return null;
  end if;
  perform private.lock_points(new.user_id);
  perform private.award(
    new.user_id, 'task:' || to_char(new.local_date, 'YYYY-MM-DD') || ':' || new.slot, 'task',
    (v_rules #>> '{awards,task}')::integer, new.local_date
  );
  return null;
end
$$;

-- A 5-minute routine finished. Counted when the row first arrives, up to the daily cap.
create function private.points_on_routine()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rules jsonb := private.points_rules();
  v_day text := to_char(new.local_date, 'YYYY-MM-DD');
  v_n integer;
begin
  if new.deleted then
    return null;
  end if;
  perform private.lock_points(new.user_id);
  select count(*) + 1 into v_n
  from public.points_ledger l
  where l.user_id = new.user_id and l.kind = 'routine' and l.local_date = new.local_date;
  if v_n <= (v_rules #>> '{caps,routinesPerDay}')::integer then
    perform private.award(
      new.user_id, 'routine:' || v_day || ':' || v_n, 'routine',
      (v_rules #>> '{awards,routine}')::integer, new.local_date
    );
  end if;
  return null;
end
$$;

-- A habit ticked for the day, up to the daily cap.
create function private.points_on_habit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rules jsonb := private.points_rules();
  v_count integer;
begin
  if not new.done then
    return null;
  end if;
  perform private.lock_points(new.user_id);
  select count(*) into v_count
  from public.points_ledger l
  where l.user_id = new.user_id and l.kind = 'habit' and l.local_date = new.local_date;
  if v_count < (v_rules #>> '{caps,habitsPerDay}')::integer then
    perform private.award(
      new.user_id, 'habit:' || to_char(new.local_date, 'YYYY-MM-DD') || ':' || new.habit_key, 'habit',
      (v_rules #>> '{awards,habit}')::integer, new.local_date
    );
  end if;
  return null;
end
$$;

-- A body check recorded: once per measure per week. Reads the measure NAME only, never the numbers.
create function private.points_on_body_entry()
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
    new.user_id, 'body:' || to_char(new.local_date, 'IYYY-"W"IW') || ':' || new.measure, 'body',
    (v_rules #>> '{awards,body}')::integer, new.local_date
  );
  return null;
end
$$;

-- The diabetes risk questions answered: once per year. Never reads the answers or the score.
create function private.points_on_ausdrisk()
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
    new.user_id, 'ausdrisk:' || to_char(new.local_date, 'YYYY'), 'ausdrisk',
    (v_rules #>> '{awards,ausdrisk}')::integer, new.local_date
  );
  return null;
end
$$;

revoke all on function private.lock_points(uuid) from public;
revoke all on function private.award(uuid, text, text, integer, date) from public;
revoke all on function private.settle_streaks(uuid) from public;
revoke all on function private.points_on_checkin() from public;
revoke all on function private.points_on_task() from public;
revoke all on function private.points_on_routine() from public;
revoke all on function private.points_on_habit() from public;
revoke all on function private.points_on_body_entry() from public;
revoke all on function private.points_on_ausdrisk() from public;

create trigger checkins_points after insert or update on public.checkins
  for each row execute function private.points_on_checkin();
create trigger task_done_points after insert or update on public.task_done
  for each row execute function private.points_on_task();
-- Insert only: saving the same routine row twice must not count twice.
create trigger routine_done_points after insert on public.routine_done
  for each row execute function private.points_on_routine();
create trigger habit_logs_points after insert or update on public.habit_logs
  for each row execute function private.points_on_habit();
create trigger body_entries_points after insert or update on public.body_entries
  for each row execute function private.points_on_body_entry();
create trigger ausdrisk_results_points after insert or update on public.ausdrisk_results
  for each row execute function private.points_on_ausdrisk();

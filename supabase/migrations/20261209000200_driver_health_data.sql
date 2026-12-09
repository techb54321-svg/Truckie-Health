-- ============================================================================
-- Truckie Health database, part 2: the driver's own health information
-- ============================================================================
-- In plain words, these tables hold what a driver records in the app:
--
--   driver_settings   roster, chosen program, height, sex (only used to pick the right
--                     waist range), next driver medical date and its checklist
--   shift_days        "today is different" changes to the normal roster
--   checkins          the one-tap daily check-in for each of the five areas
--   task_done         which of the day's three tasks were ticked
--   routine_done      5-minute routines that were finished
--   habits            the habits a driver has picked
--   habit_logs        the days a habit was ticked
--   body_entries      blood pressure, waist, weight and sleep hours
--   ausdrisk_results  the score and risk band from the diabetes risk questions
--                     (the answers themselves are never stored: there is no column for them)
--
-- The same lock is put on every one of them:
--   * READ:    only your own rows. Always allowed, even after you withdraw consent,
--              so you can still download your information.
--   * ADD or CHANGE: only your own rows, and only if you are a driver (you used an
--              access code) AND you currently agree to the core health-data consent.
--   * DELETE:  only your own rows. Always allowed.
--   * Not signed in: nothing at all.
-- Employers and coaches have no access here. (Coach access arrives in Phase 2 and will
-- need the driver's coach-sharing consent. Employers will only ever get group totals.)
--
-- Ids such as task_id are short lower-case labels that come from the app's content
-- files, for example "kickstart.stretch-1". They are checked for shape and length.

create table public.driver_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- A normal week, Monday first: seven of off / day / night / longhaul.
  roster jsonb not null default '{"pattern":["day","day","day","day","day","off","off"]}'::jsonb,
  program_id text check (program_id ~ '^[a-z0-9][a-z0-9_.-]{0,63}$'),
  program_started_on date,
  height_cm numeric(4, 1) check (height_cm between 100 and 250),
  -- Only used to choose the right waist measurement range. Empty means "not given".
  sex text check (sex in ('male', 'female')),
  medical_due_on date,
  -- Ids of the get-ready checklist items that are ticked.
  medical_checklist jsonb not null default '[]'::jsonb,
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint driver_settings_roster_shape check (
    jsonb_typeof(roster) = 'object'
    and octet_length(roster::text) <= 1000
    and case
      when jsonb_typeof(roster -> 'pattern') = 'array' then
        jsonb_array_length(roster -> 'pattern') = 7
        and (roster -> 'pattern') <@ '["off","day","night","longhaul"]'::jsonb
      else false
    end
  ),
  constraint driver_settings_checklist_shape check (
    jsonb_typeof(medical_checklist) = 'array' and octet_length(medical_checklist::text) <= 2000
  )
);

create table public.shift_days (
  user_id uuid not null references auth.users (id) on delete cascade,
  local_date date not null check (local_date >= date '2024-01-01' and local_date < date '2100-01-01'),
  shift text not null check (shift in ('off', 'day', 'night', 'longhaul')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, local_date)
);

create table public.checkins (
  user_id uuid not null references auth.users (id) on delete cascade,
  local_date date not null check (local_date >= date '2024-01-01' and local_date < date '2100-01-01'),
  area text not null check (area in ('eat', 'move', 'sleep', 'mind', 'checkups')),
  -- 1 = rough, 2 = OK, 3 = good
  value smallint not null check (value between 1 and 3),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, local_date, area)
);

create table public.task_done (
  user_id uuid not null references auth.users (id) on delete cascade,
  local_date date not null check (local_date >= date '2024-01-01' and local_date < date '2100-01-01'),
  slot smallint not null check (slot between 1 and 3),
  task_id text not null check (task_id ~ '^[a-z0-9][a-z0-9_.-]{0,63}$'),
  done boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, local_date, slot)
);

create table public.routine_done (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  local_date date not null check (local_date >= date '2024-01-01' and local_date < date '2100-01-01'),
  routine_id text not null check (routine_id ~ '^[a-z0-9][a-z0-9_.-]{0,63}$'),
  deleted boolean not null default false,
  -- When the routine was finished (the phone's time; kept as sent).
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.habits (
  user_id uuid not null references auth.users (id) on delete cascade,
  habit_key text not null check (habit_key ~ '^[a-z0-9][a-z0-9_.-]{0,63}$'),
  active boolean not null default true,
  started_on date not null check (started_on >= date '2024-01-01' and started_on < date '2100-01-01'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, habit_key)
);

create table public.habit_logs (
  user_id uuid not null references auth.users (id) on delete cascade,
  local_date date not null check (local_date >= date '2024-01-01' and local_date < date '2100-01-01'),
  habit_key text not null check (habit_key ~ '^[a-z0-9][a-z0-9_.-]{0,63}$'),
  done boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, local_date, habit_key)
);

create table public.body_entries (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  measure text not null check (measure in ('bp', 'waist', 'weight', 'sleep')),
  local_date date not null check (local_date >= date '2024-01-01' and local_date < date '2100-01-01'),
  taken_at timestamptz not null,
  -- Blood pressure only.
  systolic smallint,
  diastolic smallint,
  -- Waist in cm, weight in kg, or sleep in hours.
  value numeric(5, 1),
  -- When a driver deletes an entry the app blanks the numbers and sets this flag,
  -- so other devices learn that the entry is gone.
  deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Sanity limits only, to catch typing slips. These are NOT health thresholds.
  constraint body_entries_values_make_sense check (
    deleted
    or (
      measure = 'bp'
      and systolic is not null and systolic between 60 and 260
      and diastolic is not null and diastolic between 30 and 160
      and value is null
    )
    or (
      measure = 'waist'
      and value is not null and value between 40 and 250
      and systolic is null and diastolic is null
    )
    or (
      measure = 'weight'
      and value is not null and value between 30 and 350
      and systolic is null and diastolic is null
    )
    or (
      measure = 'sleep'
      and value is not null and value between 0 and 24
      and systolic is null and diastolic is null
    )
  )
);

create table public.ausdrisk_results (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  local_date date not null check (local_date >= date '2024-01-01' and local_date < date '2100-01-01'),
  -- Only the total is kept. The app adds it up on the phone and never sends the answers.
  score smallint not null check (score between 0 and 60),
  band text not null check (band in ('low', 'intermediate', 'high')),
  -- Which version of the questions and scoring was used.
  content_version text not null check (char_length(content_version) between 1 and 40),
  deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- The same housekeeping and the same lock for every table above
-- ----------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'driver_settings', 'shift_days', 'checkins', 'task_done', 'routine_done',
    'habits', 'habit_logs', 'body_entries', 'ausdrisk_results'
  ]
  loop
    -- "Last changed" is set by the database. The index lets a phone ask
    -- "what changed since I last looked?" quickly.
    execute format(
      'create trigger %I before insert or update on public.%I for each row execute function private.touch_row()',
      t || '_touch', t);
    execute format('create index %I on public.%I (user_id, updated_at)', t || '_sync_idx', t);

    -- Lock on, and it applies to everyone (even the table owner).
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);

    -- Start from nothing, then give signed-in users only what the app needs.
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

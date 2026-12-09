-- TEST ONLY. This file is never sent to the real database.
--
-- A real Supabase project already has some things built in: the "auth" area that holds
-- sign-in accounts, and the roles the API uses. The tests run on a tiny in-memory Postgres,
-- so this file fakes just enough of that to make the tests meaningful:
--
--   anon           = someone who is not signed in
--   authenticated  = a signed-in user (the app)
--   service_role   = our own server functions (skips the row locks, like on Supabase)
--   app_owner      = stands in for Supabase's "postgres" role, which runs the migrations.
--                    On Supabase that role is NOT a superuser, so it is not one here either.
--
-- It also copies Supabase's risky default: every new table and function in "public" is
-- wide open to anon and authenticated until a migration locks it. If a migration forgets
-- to lock something, the privacy tests fail.

-- Roles belong to the whole server, so on a shared test server they may already be there.
do $$
declare
  r text;
begin
  foreach r in array array[
    'create role anon nologin noinherit',
    'create role authenticated nologin noinherit',
    'create role service_role nologin noinherit bypassrls',
    'create role app_owner nologin nosuperuser createrole bypassrls'
  ]
  loop
    begin
      execute r;
    exception
      when duplicate_object or unique_violation then null;
    end;
  end loop;
end $$;

do $$
begin
  execute format('grant all on database %I to app_owner', current_database());
end $$;

create schema auth;

create table auth.users (
  id uuid primary key default gen_random_uuid(),
  email text unique,
  raw_user_meta_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Same logic as Supabase: the signed-in user's id comes from the login token.
create function auth.uid() returns uuid
language sql stable
as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
  )::uuid
$$;

create function auth.role() returns text
language sql stable
as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role')
  )::text
$$;

create function auth.jwt() returns jsonb
language sql stable
as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb
$$;

grant usage on schema auth to anon, authenticated, service_role, app_owner;
grant all on schema auth to app_owner;
grant all on all tables in schema auth to app_owner;
grant all on all tables in schema auth to service_role;

grant usage on schema public to anon, authenticated, service_role;
grant all on schema public to app_owner;

-- Supabase's defaults: anything the migration role creates in "public" starts wide open.
alter default privileges for role app_owner in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges for role app_owner in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges for role app_owner in schema public grant all on sequences to anon, authenticated, service_role;

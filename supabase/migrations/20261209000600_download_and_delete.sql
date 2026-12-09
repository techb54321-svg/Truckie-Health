-- ============================================================================
-- Truckie Health database, part 5: "download my data" and "delete my account"
-- ============================================================================
-- In plain words, these give every person the two privacy rights the app promises:
--
--   export_my_data()     hands back everything the database holds about the person
--                        who is signed in, and nothing about anyone else.
--   delete_my_account()  removes the signed-in person's account. Every table is tied
--                        to the account, so all of their rows go with it, straight away.
--
-- Both work for any signed-in person, with or without a role or consent. Withdrawing
-- consent must never get in the way of downloading or deleting.
--
-- One thing these cannot reach: the sign-in service keeps its own short technical logs
-- (for example the time and address of a sign-in). Those are looked after in the
-- Supabase project settings, not here. See the launch checklist.

-- The few things about a person that the app cannot read directly: the sign-in account
-- itself (email address) and rows in the server-only tables.
create function private.export_my_server_rows()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'account', (
      select jsonb_build_object('id', u.id, 'email', u.email, 'created_at', u.created_at)
      from auth.users u
      where u.id = (select auth.uid())
    ),
    'ai_usage', (
      select coalesce(jsonb_agg(to_jsonb(t) order by t.day), '[]'::jsonb)
      from public.ai_usage t
      where t.user_id = (select auth.uid())
    ),
    'access_code_redemptions', (
      select coalesce(
        jsonb_agg(
          jsonb_build_object('redeemed_at', r.redeemed_at, 'kind', c.kind, 'label', c.label)
          order by r.redeemed_at
        ),
        '[]'::jsonb
      )
      from public.access_code_redemptions r
      join public.access_codes c on c.id = r.code_id
      where r.user_id = (select auth.uid())
    ),
    'access_code_attempts', (
      select coalesce(jsonb_agg(jsonb_build_object('attempted_at', t.attempted_at) order by t.attempted_at), '[]'::jsonb)
      from public.access_code_attempts t
      where t.user_id = (select auth.uid())
    )
  )
$$;
revoke all on function private.export_my_server_rows() from public;
grant execute on function private.export_my_server_rows() to authenticated;

-- Runs with the caller's own rights, so the row locks apply here too:
-- even if this function had a mistake in it, it could not return another person's rows.
create function public.export_my_data()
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

-- Deletes the signed-in person's account. Because every table points back to the
-- account with "on delete cascade", every row of theirs is removed in the same step.
create function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'You need to be signed in.' using errcode = '28000';
  end if;
  delete from auth.users where id = v_uid;
end
$$;
revoke all on function public.delete_my_account() from public, anon, authenticated, service_role;
grant execute on function public.delete_my_account() to authenticated;

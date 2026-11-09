-- Run in Supabase SQL Editor after the migration.
-- Test updates are rolled back, leaving real Auth timestamps and audit rows unchanged.
begin;
do $$
declare
  admin_id uuid;
  member_id uuid;
  original_time timestamptz;
  test_time timestamptz := clock_timestamp() + interval '1 second';
  before_count bigint;
  after_count bigint;
begin
  select user_id into admin_id from public.admin_users order by created_at limit 1;
  if admin_id is null then raise exception 'An existing admin is required for this verification'; end if;
  select last_sign_in_at into original_time from auth.users where id = admin_id;
  select count(*) into before_count from public.admin_login_events;
  update auth.users set last_sign_in_at = test_time where id = admin_id;
  if not exists (select 1 from public.admin_login_events where user_id = admin_id and signed_in_at = test_time and source = 'login') then
    raise exception 'A new admin login was not captured';
  end if;
  update auth.users set last_sign_in_at = test_time where id = admin_id;
  select count(*) into after_count from public.admin_login_events;
  if after_count <> before_count + 1 then raise exception 'Unchanged last-sign-in timestamp was duplicated'; end if;
  update auth.users set last_sign_in_at = original_time where id = admin_id;
  select count(*) into after_count from public.admin_login_events;
  if after_count <> before_count + 1 then raise exception 'Existing login timestamp was duplicated'; end if;
  select u.id into member_id from auth.users u where not exists (select 1 from public.admin_users a where a.user_id=u.id) limit 1;
  if member_id is not null then
    update auth.users set last_sign_in_at = test_time where id = member_id;
    select count(*) into after_count from public.admin_login_events;
    if after_count <> before_count + 1 then raise exception 'Non-admin authentication was captured'; end if;
  end if;
  if has_table_privilege('anon', 'public.admin_login_events', 'select') then raise exception 'Anonymous access is permitted'; end if;
  if has_table_privilege('authenticated', 'public.admin_login_events', 'insert') or
     has_table_privilege('authenticated', 'public.admin_login_events', 'update') or
     has_table_privilege('authenticated', 'public.admin_login_events', 'delete') then
    raise exception 'Clients can modify login history';
  end if;
  if has_function_privilege('authenticated', 'public.capture_admin_login()', 'execute') then
    raise exception 'Clients can invoke the trigger function';
  end if;
  if not exists (select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname='admin_login_events' and c.relrowsecurity) then raise exception 'Login history RLS is disabled'; end if;
end $$;
select set_config('matrix.test_admin_id', (select user_id::text from public.admin_users order by created_at limit 1), true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000000', true);
set local role authenticated;
do $$ begin
  if exists (select 1 from public.admin_login_events) then raise exception 'Non-admin users can read login history'; end if;
end $$;
select set_config('request.jwt.claim.sub', current_setting('matrix.test_admin_id'), true);
do $$ begin
  if not exists (select 1 from public.admin_login_events) then raise exception 'Admins cannot read login history'; end if;
end $$;
reset role;
rollback;
select 'PASS: admin capture, duplicate protection, non-admin exclusion, read-only client permissions; test changes rolled back' as verification;

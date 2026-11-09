-- Run in Supabase SQL Editor after 20261023000000_engineer_account_identity.sql.
-- Fixtures and all changes are rolled back. Requires one existing admin.
begin;
do $$
declare
  admin_id uuid;
  owner_id uuid := gen_random_uuid();
  stranger_id uuid := gen_random_uuid();
  profile_id uuid := gen_random_uuid();
begin
  select user_id into admin_id from public.admin_users limit 1;
  if admin_id is null then raise exception 'An existing admin is required'; end if;
  insert into auth.users(id, aud, role, raw_app_meta_data, raw_user_meta_data)
  values (owner_id, 'authenticated', 'authenticated', '{"provider":"kakao","providers":["kakao"]}', '{}'),
         (stranger_id, 'authenticated', 'authenticated', '{"provider":"kakao","providers":["kakao"]}', '{}');
  perform set_config('request.jwt.claim.sub', admin_id::text, true);
  insert into public.engineers(id, user_id, slug, display_name, status, consent_confirmed)
  values (profile_id, owner_id, 'identity-test-' || profile_id, 'Account identity test', 'approved', true);
  -- A linked login may have no email or a different email from the old contact snapshot.
  update public.engineer_applicant_contacts set email = 'old-contact@example.test' where engineer_id = profile_id;
  perform set_config('matrix.identity_owner', owner_id::text, true);
  perform set_config('matrix.identity_stranger', stranger_id::text, true);
  perform set_config('matrix.identity_profile', profile_id::text, true);
end $$;
select set_config('request.jwt.claim.sub', current_setting('matrix.identity_owner'), true);
select set_config('request.jwt.claims', json_build_object('sub', current_setting('matrix.identity_owner'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$
declare profile_id uuid := current_setting('matrix.identity_profile')::uuid;
begin
  insert into public.engineer_profile_updates(engineer_id, user_id, proposed, status)
  values(profile_id, auth.uid(), '{"display_name":"Kakao owner","headline":"Sound engineer","roles":["FOH"]}', 'draft');
  perform set_config('request.jwt.claims', json_build_object('sub', current_setting('matrix.identity_owner'), 'role', 'authenticated', 'email', 'new-login@example.test')::text, true);
  update public.engineer_profile_updates set status = 'pending' where engineer_id = profile_id;
  if not exists(select 1 from public.engineer_profile_updates where engineer_id = profile_id and status = 'pending') then
    raise exception 'Owner without email could not submit an update';
  end if;
  begin
    update public.engineer_profile_updates set status = 'draft' where engineer_id = profile_id;
    raise exception 'TEST FAILURE: pending request was editable';
  exception when raise_exception then
    if sqlerrm like 'TEST FAILURE:%' then raise; end if;
    if sqlerrm <> '검토 중인 요청은 수정할 수 없습니다' then raise; end if;
  end;
end $$;
select set_config('request.jwt.claim.sub', current_setting('matrix.identity_stranger'), true);
select set_config('request.jwt.claims', json_build_object('sub', current_setting('matrix.identity_stranger'), 'role', 'authenticated', 'email', 'old-contact@example.test')::text, true);
do $$
begin
  if exists(select 1 from public.engineer_profile_updates where engineer_id = current_setting('matrix.identity_profile')::uuid) then
    raise exception 'A different account can read the owner revision';
  end if;
  begin
    insert into public.engineer_profile_updates(engineer_id, user_id, proposed, status)
    values(current_setting('matrix.identity_profile')::uuid, auth.uid(), '{}', 'draft');
    raise exception 'TEST FAILURE: a different user could claim the profile';
  exception when raise_exception then
    if sqlerrm like 'TEST FAILURE:%' then raise; end if;
    if sqlerrm <> '승인된 본인 프로필만 수정 요청할 수 있습니다' then raise; end if;
  end;
end $$;
reset role;
rollback;
select 'PASS: owner without email, changed login email, pending lock, and different-account isolation; fixtures rolled back' as verification;

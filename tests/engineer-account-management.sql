-- Run after 20261023010000_engineer_account_management.sql, as postgres.
-- All temporary accounts, profile changes, requests and audit events are rolled back.
begin;
create function pg_temp.expect_failure(statement text, expected text) returns void language plpgsql as $$
begin
  begin execute statement; raise exception 'TEST FAILURE: statement unexpectedly succeeded';
  exception when others then if sqlerrm !~ expected then raise exception 'TEST FAILURE: unexpected exception: % (expected %)',sqlerrm,expected; end if; end;
end $$;
create function pg_temp.assert_true(condition boolean,message text) returns void language plpgsql as $$
begin if condition is distinct from true then raise exception 'TEST FAILURE: %',message; end if; end $$;
do $$
declare actor uuid:=gen_random_uuid(); verified uuid:=gen_random_uuid(); kakao uuid:=gen_random_uuid(); stranger uuid:=gen_random_uuid(); email_only uuid:=gen_random_uuid(); e1 uuid:=gen_random_uuid(); e2 uuid:=gen_random_uuid(); e3 uuid:=gen_random_uuid();
begin
  insert into auth.users(id,aud,role,email,email_confirmed_at,raw_user_meta_data)
  values(actor,'authenticated','authenticated','account-mgmt-admin-'||actor||'@example.test',now(),'{"name":"Account Test Admin","secret":"never expose"}'),
        (verified,'authenticated','authenticated','account-mgmt-verified-'||verified||'@example.test',now(),'{"name":"Account Test Verified"}'),
        (kakao,'authenticated','authenticated',null,null,'{"name":"Account Test Kakao"}'),
        (stranger,'authenticated','authenticated',null,null,'{"name":"Account Test Stranger"}'),
        (email_only,'authenticated','authenticated','account-mgmt-email-'||email_only||'@example.test',now(),'{"name":"Account Test Email"}');
  insert into auth.identities(user_id,provider_id,provider,identity_data)
  values(actor,actor::text,'email',jsonb_build_object('sub',actor)),
        (verified,verified::text,'kakao',jsonb_build_object('sub',verified)),
        (kakao,kakao::text,'kakao',jsonb_build_object('sub',kakao)),
        (stranger,stranger::text,'kakao',jsonb_build_object('sub',stranger)),
        (email_only,email_only::text,'email',jsonb_build_object('sub',email_only));
  insert into public.admin_users(user_id,display_name) values(actor,'Account Test Admin');
  perform set_config('request.jwt.claim.sub',actor::text,true);
  insert into public.engineers(id,slug,display_name,headline,status,is_public,consent_confirmed)
  values(e1,'account-test-'||e1,'ACCOUNT-MGMT-TEST Verified','Existing profile','approved',true,true),
        (e2,'account-test-'||e2,'ACCOUNT-MGMT-TEST Manual','Existing profile','approved',true,true),
        (e3,'account-test-'||e3,'ACCOUNT-MGMT-TEST Cancel','Existing profile','approved',true,true);
  perform set_config('matrix.account_test.actor',actor::text,true);
  perform set_config('matrix.account_test.verified',verified::text,true);
  perform set_config('matrix.account_test.kakao',kakao::text,true);
  perform set_config('matrix.account_test.stranger',stranger::text,true);
  perform set_config('matrix.account_test.email_only',email_only::text,true);
  perform set_config('matrix.account_test.e1',e1::text,true);
  perform set_config('matrix.account_test.e2',e2::text,true);
  perform set_config('matrix.account_test.e3',e3::text,true);
end $$;

set local role anon;
select pg_temp.expect_failure($q$select public.admin_account_management()$q$,'permission denied');
reset role;
select set_config('request.jwt.claim.sub',current_setting('matrix.account_test.verified'),true);
set local role authenticated;
select pg_temp.expect_failure($q$select public.admin_account_management()$q$,'관리자 권한');
select pg_temp.expect_failure($q$insert into public.engineer_link_contacts(engineer_id,email) values(current_setting('matrix.account_test.e1')::uuid,'fake@example.test')$q$,'permission denied');
select pg_temp.expect_failure($q$select public.assign_engineer_account_owner(current_setting('matrix.account_test.e1')::uuid,auth.uid(),'existing_contact','forged verification')$q$,'permission denied');
select pg_temp.expect_failure($q$select public.admin_set_engineer_link_email(current_setting('matrix.account_test.e1')::uuid,'fake@example.test','forged verification')$q$,'관리자 권한');
select public.request_engineer_account_link(current_setting('matrix.account_test.e1')::uuid,'기존에 등록한 본인 프로필입니다. 등록된 연락처로 확인해 주세요.');
select pg_temp.expect_failure($q$select public.request_engineer_account_link(current_setting('matrix.account_test.e1')::uuid,'중복 요청을 통한 경쟁 상황 검사')$q$,'이미 검토 중');
select pg_temp.assert_true((select count(*)=1 from public.engineer_link_requests),'Owner must see exactly their own request');
select set_config('matrix.account_test.request',(select id::text from public.engineer_link_requests limit 1),true);
select set_config('request.jwt.claim.sub',current_setting('matrix.account_test.stranger'),true);
select pg_temp.assert_true(not exists(select 1 from public.engineer_link_requests),'A stranger cannot read another applicant request');
select pg_temp.assert_true(not exists(select 1 from public.engineer_link_contacts),'A stranger cannot read verification emails');
select pg_temp.assert_true(not exists(select 1 from public.engineer_link_events),'A stranger cannot read audit events');
select pg_temp.expect_failure($q$select public.cancel_engineer_account_link(current_setting('matrix.account_test.request')::uuid)$q$,'본인 요청');
select public.request_engineer_account_link(current_setting('matrix.account_test.e1')::uuid,'다른 사용자의 연결 요청도 함께 검토하도록 신청합니다.');
reset role;

select set_config('request.jwt.claim.sub',current_setting('matrix.account_test.actor'),true);
set local role authenticated;
do $$
declare page jsonb; next_page jsonb;
begin
  page:=public.admin_account_management('members','Account Test','all',0,1);
  next_page:=public.admin_account_management('members','Account Test','all',1,1);
  perform pg_temp.assert_true(jsonb_array_length(page->'items')=1 and (page->>'total')::int=5,'Member list must be bounded and counted');
  perform pg_temp.assert_true(page->'items'->0->>'id'<>next_page->'items'->0->>'id','Pagination must be deterministic');
  perform pg_temp.assert_true(position('never expose' in page::text)=0 and position('identity_data' in page::text)=0,'Auth secrets/metadata must not be projected');
  perform pg_temp.assert_true((public.admin_account_management('engineers','ACCOUNT-MGMT-TEST','unlinked',0,20)->>'total')::int=3,'All fixtures start unowned');
end $$;
select pg_temp.expect_failure($q$select public.admin_link_engineer_account(current_setting('matrix.account_test.e1')::uuid,current_setting('matrix.account_test.verified')::uuid,'verified_email','인증 이메일 검증 시도')$q$,'이메일이 일치하지');
select pg_temp.expect_failure($q$select public.admin_link_engineer_account(current_setting('matrix.account_test.e1')::uuid,current_setting('matrix.account_test.email_only')::uuid,'existing_contact','기존 연락처로 확인했습니다')$q$,'카카오가 연결된');
select pg_temp.expect_failure($q$select public.admin_link_engineer_account(current_setting('matrix.account_test.e1')::uuid,current_setting('matrix.account_test.verified')::uuid,'toString','존재하지 않는 확인 방법')$q$,'본인 확인 방법');
select pg_temp.expect_failure($q$select public.admin_set_engineer_link_email(current_setting('matrix.account_test.e1')::uuid,'invalid','연락처 확인했습니다')$q$,'올바른 연결용 이메일');
reset role;
-- Obtain the fixture's verified email as postgres; operators never receive auth-table write rights.
select set_config('matrix.account_test.verified_email',(select email from auth.users where id=current_setting('matrix.account_test.verified')::uuid),true);
set local role authenticated;
select public.admin_set_engineer_link_email(current_setting('matrix.account_test.e1')::uuid,upper(current_setting('matrix.account_test.verified_email')),'기존 연락처로 이메일을 확인했습니다.');
select public.review_engineer_account_link(current_setting('matrix.account_test.request')::uuid,true,'verified_email','등록된 이메일과 인증 이메일의 일치를 확인했습니다.');
select pg_temp.assert_true((select user_id=current_setting('matrix.account_test.verified')::uuid and status='approved' and is_public and consent_confirmed from public.engineers where id=current_setting('matrix.account_test.e1')::uuid),'Linking must preserve the published profile');
select pg_temp.assert_true((select status='approved' from public.engineer_link_requests where id=current_setting('matrix.account_test.request')::uuid),'The reviewed request is approved');
select pg_temp.assert_true((select count(*)=1 from public.engineer_link_requests where engineer_id=current_setting('matrix.account_test.e1')::uuid and status='rejected'),'Competing claims are resolved');
select pg_temp.assert_true((select count(*)=1 from public.engineer_link_events where engineer_id=current_setting('matrix.account_test.e1')::uuid and action='owner_linked' and actor_id=auth.uid() and actor_name='Account Test Admin'),'Linking audit uses the verified actor');
select pg_temp.expect_failure($q$select public.admin_link_engineer_account(current_setting('matrix.account_test.e1')::uuid,current_setting('matrix.account_test.kakao')::uuid,'existing_contact','다른 계정으로 소유자 변경 시도')$q$,'이미 소유 계정');
select pg_temp.expect_failure($q$select public.admin_link_engineer_account(current_setting('matrix.account_test.e2')::uuid,current_setting('matrix.account_test.verified')::uuid,'existing_contact','두 번째 프로필 연결 시도')$q$,'이미 다른 엔지니어');
select public.admin_link_engineer_account(current_setting('matrix.account_test.e2')::uuid,current_setting('matrix.account_test.kakao')::uuid,'existing_contact','기존 연락처로 당사자에게 2026-10-23 본인 확인 완료');
select pg_temp.assert_true((select user_id=current_setting('matrix.account_test.kakao')::uuid from public.engineers where id=current_setting('matrix.account_test.e2')::uuid),'Administrators can record verified external contact for an email-less Kakao member');
select pg_temp.assert_true((select count(*)=0 from public.admin_users where user_id in (current_setting('matrix.account_test.verified')::uuid,current_setting('matrix.account_test.kakao')::uuid)),'Linking must never grant administrator roles');
select pg_temp.expect_failure($q$select public.review_engineer_account_link(current_setting('matrix.account_test.request')::uuid,true,'verified_email','이미 처리한 요청을 중복 승인합니다')$q$,'이미 처리');

select set_config('request.jwt.claim.sub',current_setting('matrix.account_test.stranger'),true);
select public.request_engineer_account_link(current_setting('matrix.account_test.e3')::uuid,'취소와 반려 검증을 위한 본인 연결 요청입니다.');
select set_config('matrix.account_test.cancel_request',(select id::text from public.engineer_link_requests where status='pending' limit 1),true);
select public.cancel_engineer_account_link(current_setting('matrix.account_test.cancel_request')::uuid);
select pg_temp.assert_true((select status='cancelled' from public.engineer_link_requests where id=current_setting('matrix.account_test.cancel_request')::uuid),'Applicant cancellation is persisted');
select set_config('request.jwt.claim.sub',current_setting('matrix.account_test.actor'),true);
select pg_temp.expect_failure($q$select public.review_engineer_account_link(current_setting('matrix.account_test.cancel_request')::uuid,true,'existing_contact','취소된 요청을 잘못 승인하는지 확인')$q$,'이미 처리');
select set_config('request.jwt.claim.sub',current_setting('matrix.account_test.stranger'),true);
select public.request_engineer_account_link(current_setting('matrix.account_test.e3')::uuid,'반려 처리 검증을 위한 새 요청입니다.');
select set_config('matrix.account_test.reject_request',(select id::text from public.engineer_link_requests where status='pending' limit 1),true);
select set_config('request.jwt.claim.sub',current_setting('matrix.account_test.actor'),true);
select public.review_engineer_account_link(current_setting('matrix.account_test.reject_request')::uuid,false,null,'등록 당사자임을 확인할 수 없어 반려합니다.');
select pg_temp.assert_true((select user_id is null from public.engineers where id=current_setting('matrix.account_test.e3')::uuid),'Rejection must not change ownership');
select pg_temp.assert_true((select count(*)=1 from public.engineer_link_events where engineer_id=current_setting('matrix.account_test.e3')::uuid and action='request_rejected'),'Rejection is audited');
reset role;
rollback;
select 'PASS: access control, private projections, verification, approval, cancellation, audit, duplicate and ownership protection; fixtures rolled back' as verification;

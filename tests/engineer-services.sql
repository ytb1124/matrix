-- Run as postgres after 20261023030000. Fixtures and profile changes roll back.
begin;
create function pg_temp.offer_assert(ok boolean,reason text) returns void language plpgsql as $$begin if ok is distinct from true then raise exception 'TEST FAILURE: %',reason; end if; end $$;
create function pg_temp.offer_failure(statement text,expected text) returns void language plpgsql as $$begin begin execute statement; raise exception 'TEST FAILURE: unexpected success'; exception when others then if sqlerrm !~ expected then raise exception 'TEST FAILURE: % (expected %)',sqlerrm,expected; end if; end; end $$;
do $$declare owner_id uuid:=gen_random_uuid();actor_id uuid:=gen_random_uuid();stranger_id uuid:=gen_random_uuid();profile_id uuid:=gen_random_uuid();service jsonb;career jsonb;begin
insert into auth.users(id,aud,role,email) values(owner_id,'authenticated','authenticated','offer-owner-'||owner_id||'@example.test'),(actor_id,'authenticated','authenticated','offer-admin-'||actor_id||'@example.test'),(stranger_id,'authenticated','authenticated','offer-stranger-'||stranger_id||'@example.test');
insert into public.admin_users(user_id,display_name) values(actor_id,'OFFER TEST Admin');
perform set_config('request.jwt.claim.sub',actor_id::text,true);
insert into public.engineers(id,user_id,slug,display_name,headline,status,is_public,consent_confirmed,roles) values(profile_id,owner_id,'offer-test-'||profile_id,'OFFER TEST Engineer','Original headline','approved',true,true,array['FOH']);
service:='[{"id":"festival","title":"페스티벌 FOH","category":"foh","mode":"onsite","priceType":"from","amount":300000,"unit":"day","eventTypes":["festival"],"scope":"현장 운영 8시간","requirements":"일정과 장비 리스트 확인","includedHours":8,"trackLimit":null,"revisions":null,"turnaroundDays":null,"tax":"excluded","addons":[{"id":"setup","kind":"setup","label":"전날 셋업","priceType":"fixed","amount":180000,"unit":"day","note":"별도 소집 시"},{"id":"rehearsal","kind":"rehearsal","label":"당일 리허설","priceType":"included","amount":null,"unit":"hour","note":"기본 8시간 이내"}]}]'::jsonb;
career:='[{"id":"job","organization":"테스트 크루","role":"프리랜서 FOH","type":"freelance","start":"2023-03","end":"","current":true,"description":"현장 운영","url":"https://example.test/credits"}]'::jsonb;
perform set_config('matrix.offer.owner',owner_id::text,true);perform set_config('matrix.offer.actor',actor_id::text,true);perform set_config('matrix.offer.stranger',stranger_id::text,true);perform set_config('matrix.offer.profile',profile_id::text,true);perform set_config('matrix.offer.service',service::text,true);perform set_config('matrix.offer.career',career::text,true);
perform public.validate_engineer_offer_data(service,career);
end $$;
select pg_temp.offer_failure($q$select public.validate_engineer_offer_data(jsonb_set(current_setting('matrix.offer.service')::jsonb,'{0,amount}','-1'), '[]')$q$,'요금');
select pg_temp.offer_failure($q$select public.validate_engineer_offer_data(jsonb_set(current_setting('matrix.offer.service')::jsonb,'{0,unit}','"unknown"'), '[]')$q$,'단위');
select pg_temp.offer_failure($q$select public.validate_engineer_offer_data(jsonb_set(current_setting('matrix.offer.service')::jsonb,'{0,addons,1,amount}','100'), '[]')$q$,'비워');
select pg_temp.offer_failure($q$select public.validate_engineer_offer_data(jsonb_set(current_setting('matrix.offer.service')::jsonb,'{0,includedHours}','25'), '[]')$q$,'범위');
select pg_temp.offer_failure($q$select public.validate_engineer_offer_data('[]',jsonb_set(current_setting('matrix.offer.career')::jsonb,'{0,url}','"javascript:alert(1)"'))$q$,'링크');
select pg_temp.offer_failure($q$select public.validate_engineer_offer_data('[]',jsonb_set(current_setting('matrix.offer.career')::jsonb,'{0,end}','"2022-01"'))$q$,'기간');
select set_config('request.jwt.claim.sub',current_setting('matrix.offer.owner'),true);
set local role authenticated;
select pg_temp.offer_failure($q$update public.engineers set services=current_setting('matrix.offer.service')::jsonb where id=current_setting('matrix.offer.profile')::uuid$q$,'수정 요청');
insert into public.engineer_profile_updates(engineer_id,user_id,proposed,status)
select id,auth.uid(),to_jsonb(e)||jsonb_build_object('services',current_setting('matrix.offer.service')::jsonb,'career_history',current_setting('matrix.offer.career')::jsonb,'user_id',current_setting('matrix.offer.stranger'),'status','rejected'),'pending' from public.engineers e where id=current_setting('matrix.offer.profile')::uuid;
select pg_temp.offer_assert((select services='[]'::jsonb from public.engineers where id=current_setting('matrix.offer.profile')::uuid),'Public rates stay unchanged before approval');
select pg_temp.offer_failure($q$select public.review_engineer_profile_update(current_setting('matrix.offer.profile')::uuid,true,null)$q$,'관리자만');
select pg_temp.offer_failure($q$update public.engineer_profile_updates set proposed=proposed||'{"services":[]}' where engineer_id=current_setting('matrix.offer.profile')::uuid$q$,'검토 중');
select set_config('request.jwt.claim.sub',current_setting('matrix.offer.stranger'),true);
select pg_temp.offer_assert(not exists(select 1 from public.engineer_profile_updates where engineer_id=current_setting('matrix.offer.profile')::uuid),'Another member cannot read private rate drafts');
select set_config('request.jwt.claim.sub',current_setting('matrix.offer.actor'),true);
select public.review_engineer_profile_update(current_setting('matrix.offer.profile')::uuid,true,null);
select pg_temp.offer_assert((select services=current_setting('matrix.offer.service')::jsonb and career_history=current_setting('matrix.offer.career')::jsonb and user_id=current_setting('matrix.offer.owner')::uuid and status='approved' and is_public from public.engineers where id=current_setting('matrix.offer.profile')::uuid),'Approved rates/career published; ownership/public status unchanged');
-- A request made by an older editor without new keys preserves the published new fields.
update public.engineer_profile_updates set proposed=proposed-'services'-'career_history',status='pending' where engineer_id=current_setting('matrix.offer.profile')::uuid;
select public.review_engineer_profile_update(current_setting('matrix.offer.profile')::uuid,true,null);
select pg_temp.offer_assert((select services=current_setting('matrix.offer.service')::jsonb and career_history=current_setting('matrix.offer.career')::jsonb from public.engineers where id=current_setting('matrix.offer.profile')::uuid),'Legacy revisions preserve new service and career fields');
reset role;
rollback;
select 'PASS: service pricing validation, additive fees, career links, owner/review locks, approved publication and legacy request preservation; fixtures rolled back' as verification;

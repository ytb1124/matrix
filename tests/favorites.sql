-- Run as postgres after 20261024000000. Every fixture and mutation rolls back.
begin;
create function pg_temp.favorite_assert(ok boolean, reason text) returns void language plpgsql as $$begin if ok is distinct from true then raise exception 'TEST FAILURE: %',reason; end if; end $$;
create function pg_temp.favorite_denied(statement text, expected_code text) returns void language plpgsql as $$
begin
  begin execute statement; exception when others then
    if sqlstate = expected_code then return; end if;
    raise exception 'TEST FAILURE: got %, expected %',sqlstate,expected_code;
  end;
  raise exception 'TEST FAILURE: query unexpectedly succeeded';
end $$;
do $$declare owner_id uuid:=gen_random_uuid(); stranger_id uuid:=gen_random_uuid(); admin_id uuid:=gen_random_uuid(); venue_id uuid:=gen_random_uuid(); engineer_id uuid:=gen_random_uuid(); hidden_id uuid:=gen_random_uuid(); unconsented_id uuid:=gen_random_uuid(); begin
  insert into auth.users(id,aud,role,email) values(owner_id,'authenticated','authenticated','favorite-owner-'||owner_id||'@example.test'),(stranger_id,'authenticated','authenticated','favorite-other-'||stranger_id||'@example.test'),(admin_id,'authenticated','authenticated','favorite-admin-'||admin_id||'@example.test');
  insert into public.admin_users(user_id) values(admin_id);
  perform set_config('request.jwt.claim.sub',admin_id::text,true);
  insert into public.venues(id,slug,name,address_display) values(venue_id,'favorite-test-'||venue_id,'FAVORITE TEST '||venue_id,'Test fixture only');
  insert into public.engineers(id,slug,display_name,status,is_public,consent_confirmed)
    values(engineer_id,'favorite-test-'||engineer_id,'FAVORITE TEST Public','approved',true,true),
    (hidden_id,'favorite-test-'||hidden_id,'FAVORITE TEST Private','draft',false,true),
    (unconsented_id,'favorite-test-'||unconsented_id,'FAVORITE TEST No Consent','draft',false,false);
  perform set_config('matrix.favorite.owner',owner_id::text,true); perform set_config('matrix.favorite.stranger',stranger_id::text,true); perform set_config('matrix.favorite.admin',admin_id::text,true);
  perform set_config('matrix.favorite.venue',venue_id::text,true); perform set_config('matrix.favorite.engineer',engineer_id::text,true); perform set_config('matrix.favorite.hidden',hidden_id::text,true); perform set_config('matrix.favorite.unconsented',unconsented_id::text,true);
end $$;

set local role anon;
select pg_temp.favorite_denied('select * from public.venue_favorites','42501');
select pg_temp.favorite_denied('select * from public.engineer_favorites','42501');
select pg_temp.favorite_denied($q$insert into public.venue_favorites(user_id,venue_id) values(current_setting('matrix.favorite.owner')::uuid,current_setting('matrix.favorite.venue')::uuid)$q$,'42501');
reset role;
select set_config('request.jwt.claim.sub',current_setting('matrix.favorite.owner'),true);
set local role authenticated;
insert into public.venue_favorites(user_id,venue_id) values(auth.uid(),current_setting('matrix.favorite.venue')::uuid);
insert into public.engineer_favorites(user_id,engineer_id) values(auth.uid(),current_setting('matrix.favorite.engineer')::uuid);
select pg_temp.favorite_assert((select count(*)=1 from public.venue_favorites),'Owner reads their venue');
select pg_temp.favorite_assert((select count(*)=1 from public.engineer_favorites),'Owner reads their engineer');
select pg_temp.favorite_denied($q$insert into public.venue_favorites(user_id,venue_id) values(auth.uid(),current_setting('matrix.favorite.venue')::uuid)$q$,'23505');
select pg_temp.favorite_denied($q$insert into public.engineer_favorites(user_id,engineer_id) values(auth.uid(),current_setting('matrix.favorite.hidden')::uuid)$q$,'42501');
select pg_temp.favorite_denied($q$insert into public.engineer_favorites(user_id,engineer_id) values(auth.uid(),current_setting('matrix.favorite.unconsented')::uuid)$q$,'42501');
select pg_temp.favorite_denied($q$update public.venue_favorites set user_id=current_setting('matrix.favorite.stranger')::uuid$q$,'42501');
select pg_temp.favorite_denied($q$insert into public.engineer_favorites(user_id,engineer_id,created_at) values(auth.uid(),current_setting('matrix.favorite.engineer')::uuid,now())$q$,'42501');
select set_config('request.jwt.claim.sub',current_setting('matrix.favorite.stranger'),true);
select pg_temp.favorite_assert(not exists(select 1 from public.venue_favorites),'Another member cannot read saved venues');
select pg_temp.favorite_assert(not exists(select 1 from public.engineer_favorites),'Another member cannot read saved engineers');
select pg_temp.favorite_denied($q$insert into public.venue_favorites(user_id,venue_id) values(current_setting('matrix.favorite.owner')::uuid,current_setting('matrix.favorite.venue')::uuid)$q$,'42501');
delete from public.venue_favorites where user_id=current_setting('matrix.favorite.owner')::uuid;
delete from public.engineer_favorites where user_id=current_setting('matrix.favorite.owner')::uuid;
insert into public.venue_favorites(user_id,venue_id) values(auth.uid(),current_setting('matrix.favorite.venue')::uuid);
select pg_temp.favorite_assert((select count(*)=1 from public.venue_favorites),'A second member can independently save the same venue');
reset role;
select set_config('request.jwt.claim.sub',current_setting('matrix.favorite.admin'),true);
update public.engineers set status='draft',is_public=false where id=current_setting('matrix.favorite.engineer')::uuid;
select set_config('request.jwt.claim.sub',current_setting('matrix.favorite.owner'),true);
set local role authenticated;
select pg_temp.favorite_assert((select count(*)=1 from public.venue_favorites),'Another member cannot delete the owner’s saved venue');
select pg_temp.favorite_assert((select count(*)=1 from public.engineer_favorites),'Another member cannot delete the owner’s saved engineer');
delete from public.engineer_favorites where engineer_id=current_setting('matrix.favorite.engineer')::uuid;
select pg_temp.favorite_assert(not exists(select 1 from public.engineer_favorites),'Owner can remove an engineer after it becomes private');
delete from public.venue_favorites where venue_id=current_setting('matrix.favorite.venue')::uuid;
select pg_temp.favorite_assert(not exists(select 1 from public.venue_favorites),'Owner can remove their venue');
reset role;
rollback;
select 'PASS: own-row read/write/delete, anonymous and cross-account denial, no updates, unique saves, public/consent guards, hidden-profile removal. All fixtures rolled back.' as verification;

begin;
create table if not exists public.member_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null check (nickname=trim(nickname) and nickname ~ '^[A-Za-z0-9가-힣ㄱ-ㅎㅏ-ㅣ_ ]{2,20}$'),
  roles text[] not null,
  engineer_parts text[] not null default '{}',
  artist_types text[] not null default '{}',
  instruments text[] not null default '{}',
  industry_jobs text[] not null default '{}',
  other_detail text not null default '' check(length(other_detail)<=100),
  privacy_agreed_at timestamptz not null,
  service_notice_agreed_at timestamptz not null,
  marketing_agreed_at timestamptz,
  consent_version text not null,
  completed_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists member_profiles_nickname_idx on public.member_profiles(lower(nickname));
create table if not exists public.member_consent_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  privacy_agreed boolean not null,
  service_notice_agreed boolean not null,
  marketing_agreed boolean not null,
  consent_version text not null,
  created_at timestamptz not null default clock_timestamp()
);
alter table public.member_profiles enable row level security;
alter table public.member_consent_events enable row level security;
revoke all on public.member_profiles,public.member_consent_events from public,anon,authenticated;
grant select on public.member_profiles,public.member_consent_events to authenticated;
drop policy if exists "Members and admins read member profiles" on public.member_profiles;
create policy "Members and admins read member profiles" on public.member_profiles for select to authenticated using(user_id=auth.uid() or public.is_admin());
drop policy if exists "Members and admins read member consent" on public.member_consent_events;
create policy "Members and admins read member consent" on public.member_consent_events for select to authenticated using(user_id=auth.uid() or public.is_admin());

create or replace function public.save_member_profile(p_nickname text,p_roles text[],p_engineer_parts text[],p_artist_types text[],p_instruments text[],p_industry_jobs text[],p_other_detail text,p_privacy_agreed boolean,p_service_notice_agreed boolean,p_marketing_agreed boolean,p_consent_version text,p_expected_updated_at timestamptz default null)
returns public.member_profiles language plpgsql security definer set search_path='' as $$
declare previous public.member_profiles; saved public.member_profiles; clean_name text:=regexp_replace(trim(normalize(coalesce(p_nickname,''),NFC)),' +',' ','g');
begin
  if auth.uid() is null then raise exception '로그인이 필요합니다' using errcode='42501'; end if;
  perform 1 from auth.users where id=auth.uid() and deleted_at is null and (banned_until is null or banned_until<=now()) for update;
  if not found then raise exception '사용 가능한 회원 계정이 아닙니다' using errcode='42501'; end if;
  if clean_name !~ '^[A-Za-z0-9가-힣ㄱ-ㅎㅏ-ㅣ_ ]{2,20}$' then raise exception '닉네임은 한글·영문·숫자·밑줄·공백으로 2~20자 입력해 주세요'; end if;
  if lower(clean_name)=any(array['matrix','매트릭스','관리자','운영자','admin','administrator','system']) then raise exception '서비스 운영자로 오인할 수 있는 닉네임은 사용할 수 없습니다'; end if;
  if p_roles is null or cardinality(p_roles) not between 1 and 5 or array_position(p_roles,null) is not null or not p_roles<@array['engineer','artist','industry','audience','other']::text[] then raise exception '활동 분야를 선택해 주세요'; end if;
  if p_engineer_parts is null or cardinality(p_engineer_parts)>10 or array_position(p_engineer_parts,null) is not null or not p_engineer_parts<@array['foh','monitor','system','rf','recording','lighting','video','stage','backline','other']::text[] then raise exception '엔지니어 파트를 다시 선택해 주세요'; end if;
  if p_artist_types is null or cardinality(p_artist_types)>8 or array_position(p_artist_types,null) is not null or not p_artist_types<@array['vocalist','instrumentalist','rapper','dj','producer','composer','performer','other']::text[] then raise exception '아티스트 활동을 다시 선택해 주세요'; end if;
  if p_instruments is null or cardinality(p_instruments)>11 or array_position(p_instruments,null) is not null or not p_instruments<@array['guitar','bass','drums','keyboard','percussion','strings','brass','woodwind','traditional','electronic','other']::text[] then raise exception '연주 악기를 다시 선택해 주세요'; end if;
  if p_industry_jobs is null or cardinality(p_industry_jobs)>9 or array_position(p_industry_jobs,null) is not null or not p_industry_jobs<@array['venue','planning','management','directing','stagecrew','rental','education','student','other']::text[] then raise exception '담당 업무를 다시 선택해 주세요'; end if;
  if not 'engineer'=any(p_roles) then p_engineer_parts:='{}'; elsif cardinality(p_engineer_parts)=0 then raise exception '엔지니어 파트를 선택해 주세요'; end if;
  if not 'artist'=any(p_roles) then p_artist_types:='{}'; elsif cardinality(p_artist_types)=0 then raise exception '아티스트 활동을 선택해 주세요'; end if;
  if not 'instrumentalist'=any(p_artist_types) then p_instruments:='{}'; elsif cardinality(p_instruments)=0 then raise exception '연주 악기를 선택해 주세요'; end if;
  if not 'industry'=any(p_roles) then p_industry_jobs:='{}'; elsif cardinality(p_industry_jobs)=0 then raise exception '담당 업무를 선택해 주세요'; end if;
  if length(coalesce(p_other_detail,''))>100 then raise exception '추가 소개는 100자 이내로 입력해 주세요'; end if;
  if p_privacy_agreed is distinct from true or p_service_notice_agreed is distinct from true then raise exception '필수 동의 항목을 확인해 주세요'; end if;
  if p_marketing_agreed is null or p_consent_version is distinct from '2026-10-23-v1' then raise exception '최신 동의 내용을 확인하고 다시 저장해 주세요'; end if;
  select * into previous from public.member_profiles where user_id=auth.uid() for update;
  if p_expected_updated_at is distinct from previous.updated_at then raise exception '다른 화면에서 회원 정보가 변경되었습니다. 최신 정보를 다시 불러온 뒤 저장해 주세요' using errcode='40001'; end if;
  insert into public.member_profiles(user_id,nickname,roles,engineer_parts,artist_types,instruments,industry_jobs,other_detail,privacy_agreed_at,service_notice_agreed_at,marketing_agreed_at,consent_version)
  values(auth.uid(),clean_name,array(select distinct unnest(p_roles) order by 1),array(select distinct unnest(p_engineer_parts) order by 1),array(select distinct unnest(p_artist_types) order by 1),array(select distinct unnest(p_instruments) order by 1),array(select distinct unnest(p_industry_jobs) order by 1),trim(coalesce(p_other_detail,'')),coalesce(previous.privacy_agreed_at,now()),coalesce(previous.service_notice_agreed_at,now()),case when p_marketing_agreed then coalesce(previous.marketing_agreed_at,now()) else null end,p_consent_version)
  on conflict(user_id) do update set nickname=excluded.nickname,roles=excluded.roles,engineer_parts=excluded.engineer_parts,artist_types=excluded.artist_types,instruments=excluded.instruments,industry_jobs=excluded.industry_jobs,other_detail=excluded.other_detail,privacy_agreed_at=excluded.privacy_agreed_at,service_notice_agreed_at=excluded.service_notice_agreed_at,marketing_agreed_at=excluded.marketing_agreed_at,consent_version=excluded.consent_version,updated_at=clock_timestamp()
  returning * into saved;
  if previous.user_id is null or (previous.marketing_agreed_at is not null) is distinct from p_marketing_agreed or previous.consent_version is distinct from p_consent_version then
    insert into public.member_consent_events(user_id,privacy_agreed,service_notice_agreed,marketing_agreed,consent_version) values(auth.uid(),true,true,p_marketing_agreed,p_consent_version);
  end if;
  return saved;
end $$;
revoke all on function public.save_member_profile(text,text[],text[],text[],text[],text[],text,boolean,boolean,boolean,text,timestamptz) from public,anon;
grant execute on function public.save_member_profile(text,text[],text[],text[],text[],text[],text,boolean,boolean,boolean,text,timestamptz) to authenticated;

-- Include declared member profile in the existing administrator directory.
create or replace function public.admin_account_management(p_view text default 'engineers',p_search text default '',p_filter text default 'all',p_offset integer default 0,p_limit integer default 20)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb; search_text text := lower(trim(coalesce(p_search,''))); page_limit integer := least(greatest(coalesce(p_limit,20),1),50); page_offset integer := greatest(coalesce(p_offset,0),0);
begin
  if auth.uid() is null or not public.is_admin() then raise exception '관리자 권한이 필요합니다' using errcode='42501'; end if;
  if length(search_text)>200 then raise exception '검색어가 너무 깁니다'; end if;
  if p_view='engineers' then
    with rows as (
      select e.id,e.display_name,e.slug,e.status,e.user_id as owner_id,u.email as owner_email,
        coalesce(nullif(mp.nickname,''),nullif(u.raw_user_meta_data->>'name',''),nullif(u.email,''),'회원') as owner_name,
        array(select distinct i.provider from auth.identities i where i.user_id=u.id order by i.provider) as providers,
        c.email as link_email,a.email as applicant_email,
        (select count(*) from public.engineer_link_requests r where r.engineer_id=e.id and r.status='pending') as pending_requests
      from public.engineers e left join auth.users u on u.id=e.user_id left join public.member_profiles mp on mp.user_id=u.id
      left join public.engineer_link_contacts c on c.engineer_id=e.id
      left join public.engineer_applicant_contacts a on a.engineer_id=e.id
      where (search_text='' or position(search_text in lower(concat_ws(' ',e.display_name,e.slug,u.email,c.email,a.email)))>0)
        and (p_filter='all' or (p_filter='unlinked' and e.user_id is null) or (p_filter='linked' and e.user_id is not null))
    ), page as (select * from rows order by display_name,id offset page_offset limit page_limit)
    select jsonb_build_object('total',(select count(*) from rows),'items',coalesce((select jsonb_agg(to_jsonb(page) order by display_name,id) from page),'[]'::jsonb)) into result;
  elsif p_view='members' then
    with rows as (
      select u.id,coalesce(nullif(mp.nickname,''),nullif(ad.display_name,''),nullif(u.raw_user_meta_data->>'name',''),nullif(u.email,''),'회원') as display_name,
        mp.nickname,mp.roles,mp.engineer_parts,mp.artist_types,mp.instruments,mp.industry_jobs,mp.other_detail,mp.completed_at,mp.service_notice_agreed_at,mp.marketing_agreed_at,
        u.email,(u.email_confirmed_at is not null and nullif(u.email,'') is not null) as email_verified,
        array(select distinct i.provider from auth.identities i where i.user_id=u.id order by i.provider) as providers,
        (ad.user_id is not null) as is_admin,e.id as engineer_id,e.display_name as engineer_name,u.created_at,u.last_sign_in_at
      from auth.users u left join public.member_profiles mp on mp.user_id=u.id left join public.admin_users ad on ad.user_id=u.id left join public.engineers e on e.user_id=u.id
      where (search_text='' or position(search_text in lower(concat_ws(' ',u.email,u.id::text,ad.display_name,mp.nickname,u.raw_user_meta_data->>'name',e.display_name)))>0)
        and (p_filter='all' or (p_filter='kakao' and exists(select 1 from auth.identities i where i.user_id=u.id and i.provider='kakao')) or (p_filter='admin' and ad.user_id is not null))
    ), page as (select * from rows order by created_at desc,id offset page_offset limit page_limit)
    select jsonb_build_object('total',(select count(*) from rows),'items',coalesce((select jsonb_agg(to_jsonb(page) order by created_at desc,id) from page),'[]'::jsonb)) into result;
  elsif p_view='requests' then
    with rows as (
      select r.*,e.display_name as engineer_name,u.email,
        coalesce(nullif(mp.nickname,''),nullif(u.raw_user_meta_data->>'name',''),nullif(u.email,''),'회원') as display_name,
        array(select distinct i.provider from auth.identities i where i.user_id=u.id order by i.provider) as providers,
        c.email as link_email,a.email as applicant_email
      from public.engineer_link_requests r join public.engineers e on e.id=r.engineer_id join auth.users u on u.id=r.user_id left join public.member_profiles mp on mp.user_id=u.id
      left join public.engineer_link_contacts c on c.engineer_id=e.id left join public.engineer_applicant_contacts a on a.engineer_id=e.id
      where (p_filter='all' or r.status=p_filter) and (search_text='' or position(search_text in lower(concat_ws(' ',e.display_name,u.email,r.message)))>0)
    ), page as (select * from rows order by created_at desc,id offset page_offset limit page_limit)
    select jsonb_build_object('total',(select count(*) from rows),'items',coalesce((select jsonb_agg(to_jsonb(page) order by created_at desc,id) from page),'[]'::jsonb)) into result;
  elsif p_view='history' then
    with rows as (
      select h.* from public.engineer_link_events h
      where search_text='' or position(search_text in lower(concat_ws(' ',h.engineer_name,h.actor_name,h.note)))>0
    ), page as (select * from rows order by created_at desc,id desc offset page_offset limit page_limit)
    select jsonb_build_object('total',(select count(*) from rows),'items',coalesce((select jsonb_agg(to_jsonb(page) order by created_at desc,id desc) from page),'[]'::jsonb)) into result;
  else raise exception '지원하지 않는 조회입니다'; end if;
  return result;
end $$;
commit;

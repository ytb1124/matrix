begin;

-- Private operational contact, separate from the original applicant snapshot.
create table if not exists public.engineer_link_contacts (
  engineer_id uuid primary key references public.engineers(id) on delete cascade,
  email text not null check (email = lower(trim(email)) and length(email) <= 254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
create table if not exists public.engineer_link_requests (
  id uuid primary key default gen_random_uuid(),
  engineer_id uuid not null references public.engineers(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  message text not null check (length(trim(message)) between 5 and 1000),
  status text not null default 'pending' check (status in ('pending','approved','rejected','cancelled')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  review_note text
);
create unique index if not exists engineer_link_request_pending_idx
  on public.engineer_link_requests(engineer_id,user_id) where status='pending';
create index if not exists engineer_link_request_time_idx on public.engineer_link_requests(created_at desc,id);
create table if not exists public.engineer_link_events (
  id bigint generated always as identity primary key,
  engineer_id uuid not null,
  engineer_name text not null,
  actor_id uuid references auth.users(id) on delete set null,
  actor_name text not null,
  action text not null check (action in ('contact_updated','owner_linked','request_rejected')),
  user_id uuid references auth.users(id) on delete set null,
  method text,
  note text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default clock_timestamp()
);
create index if not exists engineer_link_event_time_idx on public.engineer_link_events(created_at desc,id desc);

alter table public.engineer_link_contacts enable row level security;
alter table public.engineer_link_requests enable row level security;
alter table public.engineer_link_events enable row level security;
revoke all on public.engineer_link_contacts,public.engineer_link_requests,public.engineer_link_events from public,anon,authenticated;
grant select on public.engineer_link_contacts,public.engineer_link_requests,public.engineer_link_events to authenticated;
drop policy if exists "Admins read link contacts" on public.engineer_link_contacts;
create policy "Admins read link contacts" on public.engineer_link_contacts for select to authenticated using (public.is_admin());
drop policy if exists "Owners and admins read link requests" on public.engineer_link_requests;
create policy "Owners and admins read link requests" on public.engineer_link_requests for select to authenticated using (user_id=auth.uid() or public.is_admin());
drop policy if exists "Admins read link events" on public.engineer_link_events;
create policy "Admins read link events" on public.engineer_link_events for select to authenticated using (public.is_admin());

-- Auth users/identities remain private. Only administrators can call this bounded projection.
create or replace function public.admin_account_management(p_view text default 'engineers',p_search text default '',p_filter text default 'all',p_offset integer default 0,p_limit integer default 20)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb; search_text text := lower(trim(coalesce(p_search,''))); page_limit integer := least(greatest(coalesce(p_limit,20),1),50); page_offset integer := greatest(coalesce(p_offset,0),0);
begin
  if auth.uid() is null or not public.is_admin() then raise exception '관리자 권한이 필요합니다' using errcode='42501'; end if;
  if length(search_text)>200 then raise exception '검색어가 너무 깁니다'; end if;
  if p_view='engineers' then
    with rows as (
      select e.id,e.display_name,e.slug,e.status,e.user_id as owner_id,u.email as owner_email,
        coalesce(nullif(u.raw_user_meta_data->>'name',''),nullif(u.email,''),'회원') as owner_name,
        array(select distinct i.provider from auth.identities i where i.user_id=u.id order by i.provider) as providers,
        c.email as link_email,a.email as applicant_email,
        (select count(*) from public.engineer_link_requests r where r.engineer_id=e.id and r.status='pending') as pending_requests
      from public.engineers e left join auth.users u on u.id=e.user_id
      left join public.engineer_link_contacts c on c.engineer_id=e.id
      left join public.engineer_applicant_contacts a on a.engineer_id=e.id
      where (search_text='' or position(search_text in lower(concat_ws(' ',e.display_name,e.slug,u.email,c.email,a.email)))>0)
        and (p_filter='all' or (p_filter='unlinked' and e.user_id is null) or (p_filter='linked' and e.user_id is not null))
    ), page as (select * from rows order by display_name,id offset page_offset limit page_limit)
    select jsonb_build_object('total',(select count(*) from rows),'items',coalesce((select jsonb_agg(to_jsonb(page) order by display_name,id) from page),'[]'::jsonb)) into result;
  elsif p_view='members' then
    with rows as (
      select u.id,coalesce(nullif(ad.display_name,''),nullif(u.raw_user_meta_data->>'name',''),nullif(u.email,''),'회원') as display_name,
        u.email,(u.email_confirmed_at is not null and nullif(u.email,'') is not null) as email_verified,
        array(select distinct i.provider from auth.identities i where i.user_id=u.id order by i.provider) as providers,
        (ad.user_id is not null) as is_admin,e.id as engineer_id,e.display_name as engineer_name,u.created_at,u.last_sign_in_at
      from auth.users u left join public.admin_users ad on ad.user_id=u.id left join public.engineers e on e.user_id=u.id
      where (search_text='' or position(search_text in lower(concat_ws(' ',u.email,u.id::text,ad.display_name,u.raw_user_meta_data->>'name',e.display_name)))>0)
        and (p_filter='all' or (p_filter='kakao' and exists(select 1 from auth.identities i where i.user_id=u.id and i.provider='kakao')) or (p_filter='admin' and ad.user_id is not null))
    ), page as (select * from rows order by created_at desc,id offset page_offset limit page_limit)
    select jsonb_build_object('total',(select count(*) from rows),'items',coalesce((select jsonb_agg(to_jsonb(page) order by created_at desc,id) from page),'[]'::jsonb)) into result;
  elsif p_view='requests' then
    with rows as (
      select r.*,e.display_name as engineer_name,u.email,
        coalesce(nullif(u.raw_user_meta_data->>'name',''),nullif(u.email,''),'회원') as display_name,
        array(select distinct i.provider from auth.identities i where i.user_id=u.id order by i.provider) as providers,
        c.email as link_email,a.email as applicant_email
      from public.engineer_link_requests r join public.engineers e on e.id=r.engineer_id join auth.users u on u.id=r.user_id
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

create or replace function public.admin_set_engineer_link_email(p_engineer_id uuid,p_email text,p_note text)
returns void language plpgsql security definer set search_path='' as $$
declare engineer_name text; old_email text; actor_name text; clean_email text := lower(trim(p_email));
begin
  if auth.uid() is null or not public.is_admin() then raise exception '관리자 권한이 필요합니다' using errcode='42501'; end if;
  if length(trim(coalesce(p_note,''))) not between 5 and 1000 then raise exception '확인 근거를 5~1000자로 입력하세요'; end if;
  if clean_email is null or length(clean_email)>254 or clean_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception '올바른 연결용 이메일을 입력하세요'; end if;
  select display_name into engineer_name from public.engineers where id=p_engineer_id for update;
  if not found then raise exception '엔지니어를 찾을 수 없습니다'; end if;
  select email into old_email from public.engineer_link_contacts where engineer_id=p_engineer_id;
  if old_email is not distinct from clean_email then return; end if;
  select coalesce(nullif(display_name,''),'관리자') into actor_name from public.admin_users where user_id=auth.uid();
  insert into public.engineer_link_contacts(engineer_id,email,updated_by) values(p_engineer_id,clean_email,auth.uid())
  on conflict(engineer_id) do update set email=excluded.email,updated_by=excluded.updated_by,updated_at=now();
  insert into public.engineer_link_events(engineer_id,engineer_name,actor_id,actor_name,action,note,details)
  values(p_engineer_id,engineer_name,auth.uid(),actor_name,'contact_updated',trim(p_note),jsonb_build_object('before',old_email,'after',clean_email));
end $$;

-- Internal helper: never changes Auth identities, administrator roles, or an existing owner.
create or replace function public.assign_engineer_account_owner(p_engineer_id uuid,p_user_id uuid,p_method text,p_note text)
returns void language plpgsql security definer set search_path='' as $$
declare profile public.engineers; member auth.users; known_email text; actor_name text;
begin
  if auth.uid() is null or not public.is_admin() then raise exception '관리자 권한이 필요합니다' using errcode='42501'; end if;
  if length(trim(coalesce(p_note,''))) not between 5 and 1000 then raise exception '본인 확인 근거를 5~1000자로 입력하세요'; end if;
  if p_method is null or p_method not in ('verified_email','existing_contact') then raise exception '본인 확인 방법을 선택하세요'; end if;
  -- Lock profile and member in a consistent order to prevent competing assignments.
  select * into profile from public.engineers where id=p_engineer_id for update;
  if not found then raise exception '엔지니어를 찾을 수 없습니다'; end if;
  if profile.user_id is not null then raise exception '이미 소유 계정이 연결된 프로필입니다. 새로고침 후 확인하세요'; end if;
  if profile.status<>'approved' then raise exception '공개 승인된 기존 프로필만 연결할 수 있습니다'; end if;
  select * into member from auth.users where id=p_user_id for update;
  if not found or member.deleted_at is not null or member.banned_until>now() then raise exception '사용 가능한 회원 계정을 선택하세요'; end if;
  if not exists(select 1 from auth.identities where user_id=p_user_id and provider='kakao') then raise exception '카카오가 연결된 회원 계정을 선택하세요'; end if;
  if exists(select 1 from public.engineers where user_id=p_user_id) then raise exception '이 회원은 이미 다른 엔지니어 프로필을 소유하고 있습니다'; end if;
  if exists(select 1 from public.engineer_profile_updates where engineer_id=p_engineer_id) then raise exception '기존 수정 요청을 먼저 확인해야 하는 프로필입니다'; end if;
  if p_method='verified_email' then
    select coalesce(c.email,a.email) into known_email from public.engineers e
      left join public.engineer_link_contacts c on c.engineer_id=e.id
      left join public.engineer_applicant_contacts a on a.engineer_id=e.id where e.id=p_engineer_id;
    if known_email is null or member.email_confirmed_at is null or lower(member.email) is distinct from lower(known_email) then raise exception '등록된 연결용 이메일과 회원의 인증된 이메일이 일치하지 않습니다'; end if;
  end if;
  select coalesce(nullif(display_name,''),'관리자') into actor_name from public.admin_users where user_id=auth.uid();
  update public.engineers set user_id=p_user_id where id=p_engineer_id;
  insert into public.engineer_link_events(engineer_id,engineer_name,actor_id,actor_name,action,user_id,method,note,details)
    values(p_engineer_id,profile.display_name,auth.uid(),actor_name,'owner_linked',p_user_id,p_method,trim(p_note),jsonb_build_object('before_owner',null,'after_owner',p_user_id,'email',member.email));
end $$;

create or replace function public.admin_link_engineer_account(p_engineer_id uuid,p_user_id uuid,p_method text,p_note text)
returns void language plpgsql security definer set search_path='' as $$
begin
  perform public.assign_engineer_account_owner(p_engineer_id,p_user_id,p_method,p_note);
  -- Resolve pending claims after a direct assignment, keeping an explanation for every applicant.
  update public.engineer_link_requests set status=case when user_id=p_user_id then 'approved' else 'rejected' end,
    reviewed_by=auth.uid(),reviewed_at=now(),review_note=case when user_id=p_user_id then trim(p_note) else '관리자가 본인 확인 후 다른 회원 계정에 연결했습니다.' end
    where engineer_id=p_engineer_id and status='pending';
end $$;

create or replace function public.request_engineer_account_link(p_engineer_id uuid,p_message text)
returns uuid language plpgsql security definer set search_path='' as $$
declare request_id uuid; owner_id uuid;
begin
  if auth.uid() is null or not exists(select 1 from auth.identities where user_id=auth.uid() and provider='kakao') then raise exception '카카오 로그인 후 요청할 수 있습니다' using errcode='42501'; end if;
  if length(trim(coalesce(p_message,''))) not between 5 and 1000 then raise exception '본인 확인에 필요한 설명을 5~1000자로 입력하세요'; end if;
  select user_id into owner_id from public.engineers where id=p_engineer_id and status='approved' and is_public and consent_confirmed for update;
  if not found or owner_id is not null then raise exception '연결 요청이 가능한 기존 프로필이 아닙니다'; end if;
  perform 1 from auth.users where id=auth.uid() for update;
  if exists(select 1 from public.engineers where user_id=auth.uid()) then raise exception '이미 내 프로필이 있습니다. 중복 계정은 관리자에게 문의하세요'; end if;
  if (select count(*) from public.engineer_link_requests where user_id=auth.uid() and status='pending')>=3 then raise exception '기존 연결 요청의 처리를 기다려 주세요'; end if;
  insert into public.engineer_link_requests(engineer_id,user_id,message) values(p_engineer_id,auth.uid(),trim(p_message))
  returning id into request_id;
  return request_id;
exception when unique_violation then raise exception '이미 검토 중인 연결 요청이 있습니다';
end $$;

create or replace function public.review_engineer_account_link(p_request_id uuid,p_approve boolean,p_method text,p_note text)
returns void language plpgsql security definer set search_path='' as $$
declare claim public.engineer_link_requests; profile_id uuid; actor_name text; engineer_name text;
begin
  if auth.uid() is null or not public.is_admin() then raise exception '관리자 권한이 필요합니다' using errcode='42501'; end if;
  if p_approve is null or length(trim(coalesce(p_note,''))) not between 5 and 1000 then raise exception '처리 사유를 5~1000자로 입력하세요'; end if;
  select engineer_id into profile_id from public.engineer_link_requests where id=p_request_id;
  if not found then raise exception '연결 요청을 찾을 수 없습니다'; end if;
  -- Same lock order as direct assignment: profile, member (in helper), requests.
  select display_name into engineer_name from public.engineers where id=profile_id for update;
  select * into claim from public.engineer_link_requests where id=p_request_id for update;
  if claim.status<>'pending' then raise exception '이미 처리된 연결 요청입니다'; end if;
  if p_approve then
    perform public.admin_link_engineer_account(claim.engineer_id,claim.user_id,p_method,p_note);
  else
    update public.engineer_link_requests set status='rejected',reviewed_by=auth.uid(),reviewed_at=now(),review_note=trim(p_note) where id=p_request_id;
    select coalesce(nullif(display_name,''),'관리자') into actor_name from public.admin_users where user_id=auth.uid();
    insert into public.engineer_link_events(engineer_id,engineer_name,actor_id,actor_name,action,user_id,note)
      values(claim.engineer_id,engineer_name,auth.uid(),actor_name,'request_rejected',claim.user_id,trim(p_note));
  end if;
end $$;

create or replace function public.cancel_engineer_account_link(p_request_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare profile_id uuid;
begin
  if auth.uid() is null then raise exception '로그인이 필요합니다' using errcode='42501'; end if;
  select engineer_id into profile_id from public.engineer_link_requests where id=p_request_id and user_id=auth.uid();
  perform 1 from public.engineers where id=profile_id for update;
  -- Read-only for everyone else; the applicant can cancel only their pending request.
  update public.engineer_link_requests set status='cancelled',reviewed_at=now(),review_note='신청자가 취소했습니다.' where id=p_request_id and user_id=auth.uid() and status='pending';
  if not found then raise exception '취소할 수 있는 본인 요청이 없습니다'; end if;
end $$;

revoke all on function public.assign_engineer_account_owner(uuid,uuid,text,text) from public,anon,authenticated;
revoke all on function public.admin_account_management(text,text,text,integer,integer),public.admin_set_engineer_link_email(uuid,text,text),public.admin_link_engineer_account(uuid,uuid,text,text),public.request_engineer_account_link(uuid,text),public.review_engineer_account_link(uuid,boolean,text,text),public.cancel_engineer_account_link(uuid) from public,anon;
grant execute on function public.admin_account_management(text,text,text,integer,integer),public.admin_set_engineer_link_email(uuid,text,text),public.admin_link_engineer_account(uuid,uuid,text,text),public.request_engineer_account_link(uuid,text),public.review_engineer_account_link(uuid,boolean,text,text),public.cancel_engineer_account_link(uuid) to authenticated;
commit;

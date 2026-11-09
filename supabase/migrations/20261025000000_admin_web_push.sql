begin;
create schema if not exists matrix_private;
revoke all on schema matrix_private from public,anon,authenticated;
create table if not exists matrix_private.admin_push_config (
  id boolean primary key default true check(id), token_hash bytea not null
);
create table if not exists matrix_private.admin_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.admin_users(user_id) on delete cascade,
  endpoint text not null unique,
  subscription jsonb not null,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp()
);
create table if not exists matrix_private.admin_push_jobs (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null,
  subscription_id uuid not null references matrix_private.admin_push_subscriptions(id) on delete cascade,
  kind text not null check(kind in ('registration','update','correction','test')),
  state text not null default 'pending' check(state in ('pending','sent','expired')),
  attempts integer not null default 0,
  available_at timestamptz not null default clock_timestamp(),
  lease_id uuid, lease_until timestamptz,
  created_at timestamptz not null default clock_timestamp(),
  unique(event_id,subscription_id)
);
create index if not exists admin_push_jobs_pending on matrix_private.admin_push_jobs(available_at) where state='pending';
revoke all on all tables in schema matrix_private from public,anon,authenticated;
alter table matrix_private.admin_push_subscriptions enable row level security;
alter table matrix_private.admin_push_jobs enable row level security;
alter table matrix_private.admin_push_config enable row level security;

create or replace function public.save_admin_push_subscription(p_subscription jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare v_endpoint text:=p_subscription->>'endpoint';
begin
  if auth.uid() is null or not public.is_admin() then raise exception '관리자 권한이 필요합니다' using errcode='42501'; end if;
  if octet_length(p_subscription::text)>8192 or v_endpoint is null or length(v_endpoint)>2048
    or v_endpoint !~ '^https://([a-zA-Z0-9-]+\.)*(push\.apple\.com|push\.services\.mozilla\.com|fcm\.googleapis\.com|notify\.windows\.com)/[^[:space:]]+$'
    or coalesce(p_subscription#>>'{keys,p256dh}','') !~ '^[A-Za-z0-9_-]{87}=?$'
    or coalesce(p_subscription#>>'{keys,auth}','') !~ '^[A-Za-z0-9_-]{22}={0,2}$'
  then raise exception '알림 구독 정보를 확인하세요'; end if;
  if (select count(*) from matrix_private.admin_push_subscriptions where user_id=auth.uid() and endpoint<>v_endpoint)>=10 then raise exception '등록 가능한 알림 기기는 최대 10개입니다'; end if;
  delete from matrix_private.admin_push_jobs where subscription_id in (select id from matrix_private.admin_push_subscriptions where endpoint=v_endpoint and user_id<>auth.uid());
  insert into matrix_private.admin_push_subscriptions(user_id,endpoint,subscription)
    values(auth.uid(),v_endpoint,p_subscription)
    on conflict(endpoint) do update set user_id=excluded.user_id,subscription=excluded.subscription,updated_at=clock_timestamp();
end $$;

create or replace function public.has_admin_push_subscription(p_endpoint text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or not public.is_admin() then raise exception '관리자 권한이 필요합니다' using errcode='42501'; end if;
  return exists(select 1 from matrix_private.admin_push_subscriptions where user_id=auth.uid() and endpoint=p_endpoint);
end $$;

create or replace function public.remove_admin_push_subscription(p_endpoint text)
returns void language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception '로그인이 필요합니다' using errcode='42501'; end if;
  delete from matrix_private.admin_push_subscriptions where user_id=auth.uid() and endpoint=p_endpoint;
end $$;

create or replace function public.test_admin_push_subscription(p_endpoint text)
returns void language plpgsql security definer set search_path='' as $$
declare sid uuid;
begin
  if auth.uid() is null or not public.is_admin() then raise exception '관리자 권한이 필요합니다' using errcode='42501'; end if;
  select id into sid from matrix_private.admin_push_subscriptions where user_id=auth.uid() and endpoint=p_endpoint for update;
  if sid is null then raise exception '먼저 이 기기의 알림을 켜 주세요'; end if;
  if exists(select 1 from matrix_private.admin_push_jobs where subscription_id=sid and kind='test' and created_at>clock_timestamp()-interval '1 minute') then raise exception '테스트 알림은 1분 후 다시 보낼 수 있습니다'; end if;
  insert into matrix_private.admin_push_jobs(event_id,subscription_id,kind) values(gen_random_uuid(),sid,'test');
end $$;

create or replace function matrix_private.enqueue_admin_push()
returns trigger language plpgsql security definer set search_path='' as $$
declare event uuid:=gen_random_uuid(); event_kind text;
begin
  if new.status<>'pending' then return new; end if;
  if tg_op='UPDATE' then if old.status='pending' then return new; end if; end if;
  if tg_table_name='engineers' then
    if new.user_id is null then return new; end if;
    event_kind:='registration';
  elsif tg_table_name='engineer_profile_updates' then event_kind:='update';
  else event_kind:='correction'; end if;
  insert into matrix_private.admin_push_jobs(event_id,subscription_id,kind)
    select event,s.id,event_kind from matrix_private.admin_push_subscriptions s join public.admin_users a on a.user_id=s.user_id;
  return new;
end $$;
drop trigger if exists enqueue_admin_push on public.engineers;
create trigger enqueue_admin_push after insert or update on public.engineers for each row execute function matrix_private.enqueue_admin_push();
drop trigger if exists enqueue_admin_push on public.engineer_profile_updates;
create trigger enqueue_admin_push after insert or update on public.engineer_profile_updates for each row execute function matrix_private.enqueue_admin_push();
drop trigger if exists enqueue_admin_push on public.venue_correction_requests;
create trigger enqueue_admin_push after insert or update on public.venue_correction_requests for each row execute function matrix_private.enqueue_admin_push();

create or replace function matrix_private.require_admin_push_token(p_token text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if p_token is null or length(p_token)<40 or not exists(select 1 from matrix_private.admin_push_config where id and token_hash=sha256(convert_to(p_token,'UTF8'))) then
  raise exception '알림 발송 인증에 실패했습니다' using errcode='42501';
 end if;
end $$;

create or replace function public.claim_admin_push_jobs(p_token text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
  perform matrix_private.require_admin_push_token(p_token);
  delete from matrix_private.admin_push_jobs where created_at<clock_timestamp()-interval '7 days';
  update matrix_private.admin_push_jobs set state='expired' where state='pending' and (created_at<clock_timestamp()-interval '24 hours' or (attempts>=8 and (lease_until is null or lease_until<clock_timestamp())));
  with candidates as (
    select j.id from matrix_private.admin_push_jobs j
      join matrix_private.admin_push_subscriptions s on s.id=j.subscription_id join public.admin_users a on a.user_id=s.user_id
      where j.state='pending' and j.available_at<=clock_timestamp() and (j.lease_until is null or j.lease_until<clock_timestamp())
      order by j.created_at limit 20 for update of j skip locked
  ), claimed as (
    update matrix_private.admin_push_jobs j set lease_id=gen_random_uuid(),lease_until=clock_timestamp()+interval '3 minutes',attempts=attempts+1
      from candidates c where j.id=c.id returning j.*
  )
  select coalesce(jsonb_agg(jsonb_build_object('id',j.id,'lease_id',j.lease_id,'event_id',j.event_id,'kind',j.kind,'subscription',s.subscription)),'[]'::jsonb)
    into result from claimed j join matrix_private.admin_push_subscriptions s on s.id=j.subscription_id;
  return result;
end $$;

create or replace function public.finish_admin_push_job(p_token text,p_id uuid,p_lease_id uuid,p_result text)
returns void language plpgsql security definer set search_path='' as $$
declare job matrix_private.admin_push_jobs;
begin
  perform matrix_private.require_admin_push_token(p_token);
  select * into job from matrix_private.admin_push_jobs where id=p_id and lease_id=p_lease_id and state='pending' for update;
  if not found then return; end if;
  if p_result='gone' then delete from matrix_private.admin_push_subscriptions where id=job.subscription_id;
  elsif p_result='sent' then update matrix_private.admin_push_jobs set state='sent',lease_until=null,lease_id=null where id=job.id;
  elsif p_result='retry' then update matrix_private.admin_push_jobs set available_at=clock_timestamp()+make_interval(secs=>least(3600,60*power(2,least(attempts,6))::integer)),lease_until=null,lease_id=null where id=job.id;
  else raise exception '잘못된 발송 결과입니다'; end if;
end $$;

revoke all on all functions in schema matrix_private from public,anon,authenticated;
revoke all on function public.save_admin_push_subscription(jsonb),public.has_admin_push_subscription(text),public.remove_admin_push_subscription(text),public.test_admin_push_subscription(text) from public,anon;
grant execute on function public.save_admin_push_subscription(jsonb),public.has_admin_push_subscription(text),public.remove_admin_push_subscription(text),public.test_admin_push_subscription(text) to authenticated;
revoke all on function public.claim_admin_push_jobs(text),public.finish_admin_push_job(text,uuid,uuid,text) from public,anon,authenticated;
-- These two functions only expose the push queue and require a separate, random
-- server credential. The Supabase secret key stays local and is never deployed.
grant execute on function public.claim_admin_push_jobs(text),public.finish_admin_push_job(text,uuid,uuid,text) to anon;
commit;

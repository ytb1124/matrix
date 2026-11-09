begin;
alter table public.admin_users add column if not exists display_name text;
update public.admin_users a set display_name = names.name
from auth.users u join (values
 ('ytb1124@naver.com', '유태빈'),
 ('9066ooi@gmail.com', '곽성민'),
 ('dksdbfla7869@gmail.com', '안유림'),
 ('seuug123@gmail.com', '장원두')
) as names(email, name) on lower(u.email) = names.email
where a.user_id = u.id;
update public.admin_login_events e set display_name = a.display_name
from public.admin_users a where a.user_id = e.user_id and a.display_name is not null;

create or replace function public.capture_admin_login()
returns trigger language plpgsql security definer set search_path = '' as $$
declare actor_name text;
begin
  select coalesce(nullif(a.display_name,''), nullif(trim(new.raw_user_meta_data->>'full_name'),''), nullif(trim(new.raw_user_meta_data->>'name'),''), nullif(new.email,''), '관리자')
    into actor_name from public.admin_users a where a.user_id = new.id;
  if found then
    insert into public.admin_login_events (user_id,email,display_name,signed_in_at,source)
    values (new.id,new.email,actor_name,new.last_sign_in_at,'login')
    on conflict (user_id,signed_in_at) do nothing;
  end if;
  return new;
end $$;
revoke all on function public.capture_admin_login() from public, anon, authenticated;

create table public.admin_change_events (
  id bigint generated always as identity primary key,
  actor_user_id uuid references auth.users(id) on delete set null,
  actor_name text not null,
  actor_email text,
  entity_type text not null check (entity_type in ('venue','engineer')),
  entity_id uuid not null,
  entity_name text not null,
  table_name text not null,
  record_key jsonb not null,
  operation text not null check (operation in ('INSERT','UPDATE','DELETE')),
  changes jsonb not null check (jsonb_typeof(changes)='object' and changes <> '{}'::jsonb),
  changed_at timestamptz not null default clock_timestamp()
);
create index admin_change_events_time_idx on public.admin_change_events (changed_at desc,id desc);
create index admin_change_events_entity_idx on public.admin_change_events (entity_type,entity_id,changed_at desc);
alter table public.admin_change_events enable row level security;
revoke all on public.admin_change_events from public, anon, authenticated;
grant select on public.admin_change_events to authenticated;
create policy "Admins read change history" on public.admin_change_events
 for select to authenticated using (public.is_admin());

create or replace function public.capture_admin_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  actor_id uuid := auth.uid();
  actor_name text;
  actor_email text;
  old_row jsonb := '{}'::jsonb;
  new_row jsonb := '{}'::jsonb;
  row_data jsonb;
  delta jsonb;
  target_type text;
  target_id uuid;
  target_name text;
  keys jsonb;
  before_venue text;
  after_venue text;
begin
  -- Actor comes from the verified request's JWT, including inside review RPCs.
  -- Maintenance/service-role work with no admin identity is never attributed to an admin.
  select coalesce(nullif(a.display_name,''),nullif(u.email,''),'관리자'),u.email
    into actor_name,actor_email from public.admin_users a join auth.users u on u.id=a.user_id
    where a.user_id=actor_id;
  if not found then return null; end if;
  if tg_op <> 'INSERT' then old_row := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then new_row := to_jsonb(new); end if;
  row_data := case when tg_op='DELETE' then old_row else new_row end;
  -- Ignore generated timestamps and technical row IDs. No-op saves create no event.
  select jsonb_object_agg(field, jsonb_build_object('before',old_row->field,'after',new_row->field)) into delta
  from (select jsonb_object_keys(old_row || new_row) as field) fields
  where field not in ('id','created_at','updated_at')
    and old_row->field is distinct from new_row->field;
  if delta is null then return null; end if;
  if tg_table_name='engineer_venues' then
    select name into before_venue from public.venues where id=(old_row->>'venue_id')::uuid;
    select name into after_venue from public.venues where id=(new_row->>'venue_id')::uuid;
    delta := delta || jsonb_build_object('venue_name',jsonb_build_object('before',before_venue,'after',after_venue));
  end if;
  target_type := case when tg_table_name in ('engineers','engineer_venues') then 'engineer' else 'venue' end;
  if tg_table_name='engineers' then
    target_id := (row_data->>'id')::uuid; target_name := row_data->>'display_name';
  elsif tg_table_name='venues' then
    target_id := (row_data->>'id')::uuid; target_name := row_data->>'name';
  elsif target_type='engineer' then
    target_id := (row_data->>'engineer_id')::uuid;
    select display_name into target_name from public.engineers where id=target_id;
  else
    target_id := (row_data->>'venue_id')::uuid;
    select name into target_name from public.venues where id=target_id;
  end if;
  select coalesce(jsonb_object_agg(key,value),'{}'::jsonb) into keys from jsonb_each(row_data)
    where key in ('id','venue_id','engineer_id','equipment_id','category','raw_description');
  insert into public.admin_change_events
    (actor_user_id,actor_name,actor_email,entity_type,entity_id,entity_name,table_name,record_key,operation,changes)
  values (actor_id,actor_name,actor_email,target_type,target_id,coalesce(target_name,'삭제된 항목'),tg_table_name,keys,tg_op,delta);
  return null;
end $$;
revoke all on function public.capture_admin_change() from public, anon, authenticated;
-- AFTER triggers see final values, including validation/review-trigger changes.
do $$ declare tracked text; begin
  foreach tracked in array array['venues','engineers','rental_rates','venue_staff','audio_systems','venue_facilities','sources','venue_images','venue_equipment_attachments','venue_equipment','verification_records','engineer_venues'] loop
    execute format('create trigger matrix_capture_admin_change after insert or update or delete on public.%I for each row execute function public.capture_admin_change()',tracked);
  end loop;
end $$;
commit;

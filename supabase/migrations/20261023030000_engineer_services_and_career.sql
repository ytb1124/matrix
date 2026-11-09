begin;
alter table public.engineers add column if not exists services jsonb not null default '[]'::jsonb;
alter table public.engineers add column if not exists career_history jsonb not null default '[]'::jsonb;

create or replace function public.validate_engineer_price(p_value jsonb,p_addon boolean default false)
returns void language plpgsql immutable set search_path='' as $$
declare kind text:=p_value->>'priceType'; amount jsonb:=p_value->'amount';
begin
  if kind is null or (kind not in ('fixed','from','quote') and not(p_addon and kind='included')) or coalesce(p_value->>'unit','') not in ('track','hour','day','project','session') then raise exception '요금 방식과 단위를 확인하세요'; end if;
  if kind in ('fixed','from') then
    if jsonb_typeof(amount) is distinct from 'number' or (p_value->>'amount') !~ '^[0-9]{1,9}$' then raise exception '요금은 원화 정수로 입력하세요'; end if;
    if (p_value->>'amount')::numeric not between 1 and 100000000 then raise exception '요금은 1원부터 1억 원까지 입력하세요'; end if;
  elsif amount is distinct from 'null'::jsonb then raise exception '협의·포함 요금의 금액은 비워 두세요'; end if;
end $$;

create or replace function public.validate_engineer_offer_data(p_services jsonb,p_career jsonb)
returns void language plpgsql immutable set search_path='' as $$
declare item jsonb; extra jsonb; event jsonb; key text; value jsonb; maximum integer; minimum integer; ids text[]:='{}'; extra_ids text[];
begin
  if jsonb_typeof(p_services) is distinct from 'array' or jsonb_array_length(p_services)>12 or octet_length(p_services::text)>131072 then raise exception '서비스는 최대 12개까지 등록할 수 있습니다'; end if;
  for item in select * from jsonb_array_elements(p_services) loop
    if jsonb_typeof(item) is distinct from 'object' or jsonb_typeof(item->'id') is distinct from 'string' or coalesce(length(trim(item->>'id')),0) not between 1 and 80 or item->>'id'=any(ids) then raise exception '서비스 ID를 확인하세요'; end if;
    ids:=array_append(ids,item->>'id');
    if jsonb_typeof(item->'title') is distinct from 'string' or length(trim(item->>'title')) not between 1 and 80 then raise exception '서비스 이름을 입력하세요'; end if;
    if coalesce(item->>'category','') not in ('mixing','mastering','recording','foh','monitor','system_tuning','rf','technician','stage','backline','other') or coalesce(item->>'mode','') not in ('remote','onsite','hybrid') or coalesce(item->>'tax','') not in ('included','excluded','discuss') then raise exception '서비스 종류·작업 방식·부가세를 확인하세요'; end if;
    if jsonb_typeof(item->'scope') is distinct from 'string' or length(item->>'scope')>1200 or jsonb_typeof(item->'requirements') is distinct from 'string' or length(item->>'requirements')>1000 then raise exception '작업 범위와 조건을 확인하세요'; end if;
    perform public.validate_engineer_price(item,false);
    if jsonb_typeof(item->'eventTypes') is distinct from 'array' or jsonb_array_length(item->'eventTypes')>6 then raise exception '공연 형태를 확인하세요'; end if;
    for event in select * from jsonb_array_elements(item->'eventTypes') loop
      if jsonb_typeof(event) is distinct from 'string' or event#>>'{}' not in ('concert','festival','corporate','tour','broadcast','other') then raise exception '공연 형태를 확인하세요'; end if;
    end loop;
    foreach key in array array['includedHours','trackLimit','revisions','turnaroundDays'] loop
      value:=item->key;
      if value is null then raise exception '서비스 기준 필드가 누락되었습니다'; end if;
      if value<>'null'::jsonb then
        if jsonb_typeof(value) is distinct from 'number' or value::text !~ '^[0-9]{1,4}$' then raise exception '서비스 기준을 정수로 입력하세요'; end if;
        maximum:=case key when 'includedHours' then 24 when 'trackLimit' then 9999 when 'revisions' then 99 else 365 end;
        minimum:=case key when 'revisions' then 0 else 1 end;
        if (value::text)::integer not between minimum and maximum then raise exception '서비스 기준 값의 범위를 확인하세요'; end if;
      end if;
    end loop;
    if jsonb_typeof(item->'addons') is distinct from 'array' or jsonb_array_length(item->'addons')>8 then raise exception '추가 조건은 서비스당 최대 8개입니다'; end if;
    extra_ids:='{}';
    for extra in select * from jsonb_array_elements(item->'addons') loop
      if jsonb_typeof(extra) is distinct from 'object' or jsonb_typeof(extra->'id') is distinct from 'string' or coalesce(length(trim(extra->>'id')),0) not between 1 and 80 or extra->>'id'=any(extra_ids) then raise exception '추가 조건 ID를 확인하세요'; end if;
      extra_ids:=array_append(extra_ids,extra->>'id');
      if coalesce(extra->>'kind','') not in ('setup','rehearsal','overtime','travel','accommodation','equipment','other') or jsonb_typeof(extra->'label') is distinct from 'string' or length(trim(extra->>'label')) not between 1 and 80 or jsonb_typeof(extra->'note') is distinct from 'string' or length(extra->>'note')>500 then raise exception '추가 조건 이름과 설명을 확인하세요'; end if;
      perform public.validate_engineer_price(extra,true);
    end loop;
  end loop;
  if jsonb_typeof(p_career) is distinct from 'array' or jsonb_array_length(p_career)>25 or octet_length(p_career::text)>131072 then raise exception '경력은 최대 25개까지 등록할 수 있습니다'; end if;
  ids:='{}';
  for item in select * from jsonb_array_elements(p_career) loop
    if jsonb_typeof(item) is distinct from 'object' or jsonb_typeof(item->'id') is distinct from 'string' or coalesce(length(trim(item->>'id')),0) not between 1 and 80 or item->>'id'=any(ids) then raise exception '경력 ID를 확인하세요'; end if;
    ids:=array_append(ids,item->>'id');
    if jsonb_typeof(item->'role') is distinct from 'string' or length(trim(item->>'role')) not between 1 and 120 or jsonb_typeof(item->'organization') is distinct from 'string' or length(item->>'organization')>120 or jsonb_typeof(item->'description') is distinct from 'string' or length(item->>'description')>1500 then raise exception '경력 역할·소속·설명을 확인하세요'; end if;
    if coalesce(item->>'type','') not in ('freelance','fulltime','contract','parttime','other') or jsonb_typeof(item->'current') is distinct from 'boolean' then raise exception '경력 형태와 활동 상태를 확인하세요'; end if;
    foreach key in array array['start','end'] loop
      if jsonb_typeof(item->key) is distinct from 'string' or ((item->>key)<>'' and (item->>key) !~ '^(19|20|21)[0-9]{2}-(0[1-9]|1[0-2])$') then raise exception '경력 날짜는 연월로 입력하세요'; end if;
    end loop;
    if ((item->>'current')::boolean and item->>'end'<>'') or (item->>'start'<>'' and item->>'end'<>'' and item->>'end'<item->>'start') then raise exception '경력 시작·종료 기간을 확인하세요'; end if;
    if jsonb_typeof(item->'url') is distinct from 'string' or length(item->>'url')>2000 or (item->>'url'<>'' and item->>'url' !~ '^https?://[^[:space:]]+$') then raise exception '경력 링크를 확인하세요'; end if;
  end loop;
end $$;

create or replace function public.guard_engineer_offer_data()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_table_name='engineers' then perform public.validate_engineer_offer_data(new.services,new.career_history);
  else
    if new.proposed ? 'services' then perform public.validate_engineer_offer_data(new.proposed->'services','[]'::jsonb); end if;
    if new.proposed ? 'career_history' then perform public.validate_engineer_offer_data('[]'::jsonb,new.proposed->'career_history'); end if;
  end if;
  return new;
end $$;
drop trigger if exists validate_engineer_offers on public.engineers;
create trigger validate_engineer_offers before insert or update on public.engineers for each row execute function public.guard_engineer_offer_data();
drop trigger if exists validate_engineer_offers on public.engineer_profile_updates;
create trigger validate_engineer_offers before insert or update on public.engineer_profile_updates for each row execute function public.guard_engineer_offer_data();
revoke all on function public.validate_engineer_price(jsonb,boolean),public.validate_engineer_offer_data(jsonb,jsonb),public.guard_engineer_offer_data() from public,anon,authenticated;

-- Preserve existing review and owner locks; approved changes include new fields.
create or replace function public.review_engineer_profile_update(p_engineer_id uuid, p_approve boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare request_row public.engineer_profile_updates%rowtype;
declare proposed_row public.engineers%rowtype;
begin
  if not public.is_admin() then raise exception '관리자만 검토할 수 있습니다'; end if;
  select * into request_row from public.engineer_profile_updates where engineer_id = p_engineer_id and status = 'pending' for update;
  if not found then raise exception '검토 대기 중인 수정 요청이 없습니다'; end if;
  if not p_approve then
    if nullif(trim(p_reason), '') is null then raise exception '반려 사유를 입력하세요'; end if;
    update public.engineer_profile_updates set status = 'rejected', rejection_reason = trim(p_reason) where engineer_id = p_engineer_id;
    return;
  end if;
  proposed_row := jsonb_populate_record(null::public.engineers, request_row.proposed);
  update public.engineers set
    display_name = proposed_row.display_name, headline = proposed_row.headline, bio = proposed_row.bio,
    region = proposed_row.region, career_start_year = proposed_row.career_start_year,
    roles = proposed_row.roles, activity_areas = proposed_row.activity_areas,
    specialties = proposed_row.specialties, genres = proposed_row.genres, skills = proposed_row.skills,
    equipment = proposed_row.equipment, credits = proposed_row.credits,
    venue_experiences = proposed_row.venue_experiences, links = proposed_row.links,
    contact_url = proposed_row.contact_url, sns_url = proposed_row.sns_url, portfolio_url = proposed_row.portfolio_url,
    profile_image_url = proposed_row.profile_image_url,
    profile_image_storage_path = proposed_row.profile_image_storage_path,
    services = coalesce(proposed_row.services, engineers.services),
    career_history = coalesce(proposed_row.career_history, engineers.career_history)
  where id = p_engineer_id and user_id = request_row.user_id and status = 'approved';
  if not found then raise exception '승인된 프로필을 찾을 수 없습니다'; end if;
  update public.engineer_profile_updates set status = 'approved', rejection_reason = null where engineer_id = p_engineer_id;
end $$;
revoke all on function public.review_engineer_profile_update(uuid, boolean, text) from public;
grant execute on function public.review_engineer_profile_update(uuid, boolean, text) to authenticated;

commit;

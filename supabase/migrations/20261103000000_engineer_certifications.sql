begin;

alter table public.engineers add column if not exists certifications jsonb not null default '[]'::jsonb;

create or replace function public.validate_engineer_certifications(items jsonb)
returns void language plpgsql set search_path = '' as $$
declare item jsonb; acquired date;
begin
  if jsonb_typeof(items) is distinct from 'array' then raise exception '자격증 목록을 확인하세요'; end if;
  if jsonb_array_length(items) > 25 or octet_length(items::text) > 32768 then raise exception '자격증은 최대 25개까지 등록할 수 있습니다'; end if;
  for item in select * from jsonb_array_elements(items) loop
    if jsonb_typeof(item) is distinct from 'object'
      or jsonb_typeof(item->'name') is distinct from 'string'
      or length(trim(item->>'name')) not between 1 and 120
      or jsonb_typeof(item->'issuer') is distinct from 'string' or length(item->>'issuer') > 120
      or jsonb_typeof(item->'date') is distinct from 'string'
    then raise exception '자격증명과 발급기관을 확인하세요'; end if;
    if item->>'date' <> '' then
      if item->>'date' !~ '^(19|20|21)[0-9]{2}-[0-9]{2}-[0-9]{2}$' then raise exception '자격증 취득일을 확인하세요'; end if;
      begin
        acquired := (item->>'date')::date;
      exception when datetime_field_overflow or invalid_datetime_format then
        raise exception '자격증 취득일을 확인하세요';
      end;
    end if;
  end loop;
end $$;

create or replace function public.guard_engineer_certifications()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'engineers' then
    perform public.validate_engineer_certifications(new.certifications);
  elsif new.proposed ? 'certifications' then
    perform public.validate_engineer_certifications(new.proposed->'certifications');
  end if;
  return new;
end $$;
create or replace trigger validate_engineer_certifications before insert or update on public.engineers for each row execute function public.guard_engineer_certifications();
create or replace trigger validate_engineer_certifications before insert or update on public.engineer_profile_updates for each row execute function public.guard_engineer_certifications();
revoke all on function public.validate_engineer_certifications(jsonb), public.guard_engineer_certifications() from public, anon, authenticated;

-- Preserve certifications for reviews submitted before this field was introduced.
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
    career_history = coalesce(proposed_row.career_history, engineers.career_history),
    certifications = coalesce(proposed_row.certifications, engineers.certifications)
  where id = p_engineer_id and user_id = request_row.user_id and status = 'approved';
  if not found then raise exception '승인된 프로필을 찾을 수 없습니다'; end if;
  update public.engineer_profile_updates set status = 'approved', rejection_reason = null where engineer_id = p_engineer_id;
end $$;
revoke all on function public.review_engineer_profile_update(uuid, boolean, text) from public;
grant execute on function public.review_engineer_profile_update(uuid, boolean, text) to authenticated;


commit;

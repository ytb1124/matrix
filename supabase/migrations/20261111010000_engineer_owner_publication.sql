begin;

-- The only social login offered by MATRIX is Kakao. Reject OAuth sessions
-- with another linked social identity because AMR does not identify providers.
create or replace function public.can_publish_own_engineer_profile()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt()->'amr' @> '[{"method":"oauth"}]'::jsonb, false)
    and exists (select 1 from auth.identities where user_id = auth.uid() and provider = 'kakao')
    and not exists (
      select 1 from auth.identities
      where user_id = auth.uid() and provider not in ('kakao', 'email', 'phone')
    );
$$;

-- Approved owners publish through the RPC below. Regular table updates
-- still serve registration drafts and the administrator's existing workflow.
drop policy if exists "Engineers update own profile" on public.engineers;
create policy "Engineers update own profile" on public.engineers for update to authenticated
using (user_id = auth.uid() and status <> 'approved')
with check (user_id = auth.uid() and status <> 'approved');

create or replace function public.guard_engineer_submission() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() then
    if new.status = 'approved' then
      if not new.consent_confirmed then raise exception '공개 동의가 필요합니다'; end if;
      new.is_public := true;
      new.rejection_reason := null;
      new.approved_at := coalesce(new.approved_at, now());
    elsif new.status in ('pending', 'rejected', 'draft') then
      new.is_public := false;
      new.approved_at := null;
      if new.status = 'rejected' and nullif(trim(new.rejection_reason), '') is null then raise exception '반려 사유를 입력하세요'; end if;
    end if;
    return new;
  end if;
  if auth.uid() is null or new.user_id is distinct from auth.uid() then raise exception '본인 프로필만 수정할 수 있습니다'; end if;
  if tg_op = 'INSERT' then
    new.status := 'draft'; new.is_public := false; new.approved_at := null; new.rejection_reason := null;
  else
    if old.user_id is distinct from new.user_id or old.id is distinct from new.id then raise exception '프로필 소유자는 변경할 수 없습니다'; end if;
    if old.status = 'approved' then
      if not public.can_publish_own_engineer_profile() then
        raise exception '카카오로 로그인한 후 공개 프로필을 저장해 주세요' using errcode = '42501';
      end if;
      if (new.status, new.is_public, new.consent_confirmed, new.approved_at, new.slug, new.rejection_reason)
        is distinct from (old.status, old.is_public, old.consent_confirmed, old.approved_at, old.slug, old.rejection_reason) then
        raise exception '공개 상태와 프로필 주소는 변경할 수 없습니다';
      end if;
      return new;
    end if;
    new.is_public := old.is_public; new.approved_at := old.approved_at;
    if new.status = 'pending' and old.status in ('draft', 'rejected', 'pending') then
      if not new.consent_confirmed then raise exception '공개 동의가 필요합니다'; end if;
      if nullif(trim(new.display_name), '') is null or cardinality(new.roles) = 0 or nullif(trim(coalesce(new.headline, '')), '') is null then raise exception '이름, 역할, 한 줄 소개를 입력해야 제출할 수 있습니다'; end if;
      new.rejection_reason := null;
    elsif new.status is distinct from old.status then raise exception '허용되지 않은 상태 변경입니다';
    else new.rejection_reason := old.rejection_reason;
    end if;
  end if;
  return new;
end $$;

create or replace function public.publish_own_engineer_profile(
  p_engineer_id uuid, p_profile jsonb, p_expected_updated_at timestamptz
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  current_profile public.engineers%rowtype;
  proposed public.engineers%rowtype;
begin
  if not public.can_publish_own_engineer_profile() then
    raise exception '카카오로 로그인한 후 공개 프로필을 저장해 주세요' using errcode = '42501';
  end if;

  -- Match the admin review lock order so an older pending request cannot
  -- overwrite a saved profile.
  perform 1 from public.engineer_profile_updates
    where engineer_id = p_engineer_id and user_id = auth.uid() for update;
  select * into current_profile from public.engineers
    where id = p_engineer_id and user_id = auth.uid()
      and status = 'approved' and is_public and consent_confirmed for update;
  if not found then
    raise exception '승인된 본인 공개 프로필만 저장할 수 있습니다' using errcode = '42501';
  end if;
  if current_profile.updated_at is distinct from p_expected_updated_at then
    raise exception '프로필이 최근 변경되었습니다. 새로고침 후 다시 저장해 주세요';
  end if;

  proposed := jsonb_populate_record(current_profile, p_profile);
  if nullif(btrim(proposed.display_name), '') is null
     or nullif(btrim(proposed.headline), '') is null
     or coalesce(cardinality(proposed.roles), 0) = 0 then
    raise exception '이름, 한 줄 소개, 역할을 입력해 주세요';
  end if;
  if coalesce(proposed.profile_image_url, '') !~ '^https?://[^[:space:]]+$'
     or coalesce(proposed.contact_url, '') !~* '^(https?://[^[:space:]]+|tel:[+]?[0-9]{7,15}|mailto:[^:[:space:]?@]+@[^:[:space:]?@]+[.][^:[:space:]?@]+)$'
     or coalesce(jsonb_array_length(proposed.services), 0) = 0 then
    raise exception '프로필 사진, 공개 연락처, 업무별 요금을 입력해 주세요';
  end if;

  update public.engineers set
    display_name = proposed.display_name, headline = proposed.headline, bio = proposed.bio,
    region = proposed.region, career_start_year = proposed.career_start_year,
    roles = proposed.roles, activity_areas = proposed.activity_areas, specialties = proposed.specialties,
    genres = proposed.genres, skills = proposed.skills, equipment = proposed.equipment,
    credits = proposed.credits, venue_experiences = proposed.venue_experiences, links = proposed.links,
    contact_url = proposed.contact_url, sns_url = proposed.sns_url, portfolio_url = proposed.portfolio_url,
    profile_image_url = proposed.profile_image_url, profile_image_storage_path = proposed.profile_image_storage_path,
    services = proposed.services, career_history = proposed.career_history, certifications = proposed.certifications
  where id = current_profile.id;

  delete from public.engineer_profile_updates
    where engineer_id = current_profile.id and user_id = auth.uid() and status <> 'approved';
end $$;

revoke all on function public.can_publish_own_engineer_profile(),
  public.publish_own_engineer_profile(uuid, jsonb, timestamptz) from public, anon, authenticated;
grant execute on function public.can_publish_own_engineer_profile(),
  public.publish_own_engineer_profile(uuid, jsonb, timestamptz) to authenticated;

commit;

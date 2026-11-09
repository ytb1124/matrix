-- Approved profiles remain public until an admin accepts the owner's changes.
create table if not exists public.engineer_profile_updates (
  engineer_id uuid primary key references public.engineers(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  proposed jsonb not null,
  status text not null default 'draft' check (status in ('draft', 'pending', 'approved', 'rejected')),
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.engineer_profile_updates enable row level security;
grant select, insert, update on public.engineer_profile_updates to authenticated;
drop policy if exists "Owners read engineer profile updates" on public.engineer_profile_updates;
create policy "Owners read engineer profile updates" on public.engineer_profile_updates for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists "Owners create engineer profile updates" on public.engineer_profile_updates;
create policy "Owners create engineer profile updates" on public.engineer_profile_updates for insert to authenticated with check (user_id = auth.uid() or public.is_admin());
drop policy if exists "Owners edit engineer profile updates" on public.engineer_profile_updates;
create policy "Owners edit engineer profile updates" on public.engineer_profile_updates for update to authenticated using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());

create or replace function public.guard_engineer_profile_update() returns trigger language plpgsql security definer set search_path = public as $$
declare owner_id uuid;
declare registered_email text;
begin
  select user_id into owner_id from public.engineers where id = new.engineer_id and status = 'approved';
  if owner_id is null or owner_id is distinct from new.user_id then raise exception '승인된 본인 프로필만 수정 요청할 수 있습니다'; end if;
  if not public.is_admin() then
    if auth.uid() is distinct from new.user_id then raise exception '본인 프로필만 수정할 수 있습니다'; end if;
    select email into registered_email from public.engineer_applicant_contacts where engineer_id = new.engineer_id;
    if registered_email is null or lower(registered_email) is distinct from lower(auth.jwt() ->> 'email') then
      raise exception '등록 때 사용한 이메일로 다시 인증해 주세요';
    end if;
    if tg_op = 'UPDATE' and (old.engineer_id is distinct from new.engineer_id or old.user_id is distinct from new.user_id or old.status = 'pending') then raise exception '검토 중인 요청은 수정할 수 없습니다'; end if;
    if new.status not in ('draft', 'pending') then raise exception '허용되지 않은 상태 변경입니다'; end if;
    new.rejection_reason := null;
    if new.status = 'pending' and (
      nullif(trim(new.proposed->>'display_name'), '') is null or
      nullif(trim(new.proposed->>'headline'), '') is null or
      jsonb_array_length(coalesce(new.proposed->'roles', '[]'::jsonb)) = 0
    ) then raise exception '이름, 한 줄 소개, 역할을 입력해야 제출할 수 있습니다'; end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists guard_engineer_profile_update on public.engineer_profile_updates;
create trigger guard_engineer_profile_update before insert or update on public.engineer_profile_updates for each row execute function public.guard_engineer_profile_update();

-- The earlier trigger allowed owners to change approved public rows directly.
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
    if old.status = 'approved' then raise exception '승인된 프로필은 수정 요청을 제출하세요'; end if;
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
    profile_image_storage_path = proposed_row.profile_image_storage_path
  where id = p_engineer_id and user_id = request_row.user_id and status = 'approved';
  if not found then raise exception '승인된 프로필을 찾을 수 없습니다'; end if;
  update public.engineer_profile_updates set status = 'approved', rejection_reason = null where engineer_id = p_engineer_id;
end $$;
revoke all on function public.review_engineer_profile_update(uuid, boolean, text) from public;
grant execute on function public.review_engineer_profile_update(uuid, boolean, text) to authenticated;

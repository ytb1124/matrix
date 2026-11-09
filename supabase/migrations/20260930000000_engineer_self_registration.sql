-- Keep legacy admin-created engineers and their slugs intact.
alter table public.engineers add column if not exists user_id uuid unique references auth.users(id) on delete set null;
alter table public.engineers add column if not exists applicant_email text;
alter table public.engineers add column if not exists headline text;
alter table public.engineers add column if not exists region text;
alter table public.engineers add column if not exists career_start_year integer check (career_start_year is null or career_start_year between 1950 and 2100);
alter table public.engineers add column if not exists status text not null default 'draft' check (status in ('draft','pending','approved','rejected'));
alter table public.engineers add column if not exists rejection_reason text;
alter table public.engineers add column if not exists approved_at timestamptz;
alter table public.engineers add column if not exists credits jsonb not null default '[]'::jsonb check (jsonb_typeof(credits) = 'array');
alter table public.engineers add column if not exists genres text[] not null default '{}';
alter table public.engineers add column if not exists skills text[] not null default '{}';
alter table public.engineers add column if not exists equipment jsonb not null default '[]'::jsonb check (jsonb_typeof(equipment) = 'array');
alter table public.engineers add column if not exists links jsonb not null default '[]'::jsonb check (jsonb_typeof(links) = 'array');
alter table public.engineers add column if not exists venue_experiences jsonb not null default '[]'::jsonb check (jsonb_typeof(venue_experiences) = 'array');
update public.engineers set status = 'approved', approved_at = coalesce(approved_at, updated_at) where user_id is null and is_public and consent_confirmed and status = 'draft';
create index if not exists engineer_roles_search_idx on public.engineers using gin (roles);
create index if not exists engineer_genres_search_idx on public.engineers using gin (genres);
create index if not exists engineer_skills_search_idx on public.engineers using gin (skills);
create index if not exists engineer_equipment_search_idx on public.engineers using gin (equipment);
create index if not exists engineer_venue_experiences_search_idx on public.engineers using gin (venue_experiences);
create index if not exists engineer_status_idx on public.engineers (status, updated_at desc);

create or replace function public.guard_engineer_submission() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() then
    if new.status = 'approved' then
      if not new.consent_confirmed then raise exception '공개 동의가 필요합니다'; end if;
      new.is_public := true;
      new.rejection_reason := null;
      new.approved_at := coalesce(new.approved_at, now());
    elsif new.status in ('pending','rejected','draft') then
      new.is_public := false;
      new.approved_at := null;
      if new.status = 'rejected' and nullif(trim(new.rejection_reason), '') is null then
        raise exception '반려 사유를 입력하세요';
      end if;
    end if;
    return new;
  end if;
  if auth.uid() is null or new.user_id is distinct from auth.uid() then
    raise exception '본인 프로필만 수정할 수 있습니다';
  end if;
  if tg_op = 'INSERT' then
    new.applicant_email := auth.jwt() ->> 'email';
    new.status := 'draft';
    new.is_public := false;
    new.approved_at := null;
    new.rejection_reason := null;
  else
    if old.user_id is distinct from new.user_id or old.id is distinct from new.id or old.applicant_email is distinct from new.applicant_email then
      raise exception '프로필 소유자는 변경할 수 없습니다';
    end if;
    new.is_public := old.is_public;
    new.approved_at := old.approved_at;
    if old.status = 'approved' then
      new.status := 'approved';
      new.rejection_reason := null;
    elsif new.status = 'pending' and old.status in ('draft','rejected','pending') then
      if not new.consent_confirmed then raise exception '공개 동의가 필요합니다'; end if;
      if nullif(trim(new.display_name), '') is null or cardinality(new.roles) = 0 or nullif(trim(coalesce(new.headline,'')), '') is null then
        raise exception '이름, 역할, 한 줄 소개를 입력해야 제출할 수 있습니다';
      end if;
      new.rejection_reason := null;
    elsif new.status is distinct from old.status then
      raise exception '허용되지 않은 상태 변경입니다';
    else
      new.rejection_reason := old.rejection_reason;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists guard_engineer_submission on public.engineers;
create trigger guard_engineer_submission before insert or update on public.engineers for each row execute function public.guard_engineer_submission();

drop policy if exists "Public read published engineers" on public.engineers;
create policy "Public read published engineers" on public.engineers for select using (status = 'approved' and is_public and consent_confirmed);
drop policy if exists "Engineers read own profile" on public.engineers;
create policy "Engineers read own profile" on public.engineers for select to authenticated using (user_id = auth.uid());
drop policy if exists "Engineers create own profile" on public.engineers;
create policy "Engineers create own profile" on public.engineers for insert to authenticated with check (user_id = auth.uid() and status = 'draft' and is_public = false);
drop policy if exists "Engineers update own profile" on public.engineers;
create policy "Engineers update own profile" on public.engineers for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
-- Admin policy from the existing schema remains in place.
drop policy if exists "Public read engineer venues" on public.engineer_venues;
create policy "Public read engineer venues" on public.engineer_venues for select using (exists (select 1 from public.engineers where id = engineer_id and status = 'approved' and is_public and consent_confirmed));
-- User images live under their auth UUID; legacy/admin images use the existing policy.
drop policy if exists "Engineers upload own image objects" on storage.objects;
create policy "Engineers upload own image objects" on storage.objects for insert to authenticated with check (bucket_id = 'engineer-images' and split_part(name, '/', 1) = auth.uid()::text);
drop policy if exists "Engineers delete own image objects" on storage.objects;
create policy "Engineers delete own image objects" on storage.objects for delete to authenticated using (bucket_id = 'engineer-images' and split_part(name, '/', 1) = auth.uid()::text);

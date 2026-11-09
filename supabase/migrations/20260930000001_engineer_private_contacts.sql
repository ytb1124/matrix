-- Keep applicant email outside publicly readable engineer profiles.
create table if not exists public.engineer_applicant_contacts (
  engineer_id uuid primary key references public.engineers(id) on delete cascade,
  email text,
  created_at timestamptz not null default now()
);
alter table public.engineer_applicant_contacts enable row level security;
revoke all on public.engineer_applicant_contacts from anon;
grant select on public.engineer_applicant_contacts to authenticated;
drop policy if exists "Admins read engineer applicant contacts" on public.engineer_applicant_contacts;
create policy "Admins read engineer applicant contacts" on public.engineer_applicant_contacts for select to authenticated using (public.is_admin());
insert into public.engineer_applicant_contacts (engineer_id, email)
select id, applicant_email from public.engineers where user_id is not null and applicant_email is not null
on conflict (engineer_id) do update set email = excluded.email;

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
    new.status := 'draft';
    new.is_public := false;
    new.approved_at := null;
    new.rejection_reason := null;
  else
    if old.user_id is distinct from new.user_id or old.id is distinct from new.id then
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
create or replace function public.capture_engineer_applicant_contact() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.user_id is not null then
    insert into public.engineer_applicant_contacts (engineer_id, email)
    values (new.id, auth.jwt() ->> 'email')
    on conflict (engineer_id) do nothing;
  end if;
  return new;
end $$;
drop trigger if exists capture_engineer_applicant_contact on public.engineers;
create trigger capture_engineer_applicant_contact after insert on public.engineers for each row execute function public.capture_engineer_applicant_contact();
alter table public.engineers drop column if exists applicant_email;

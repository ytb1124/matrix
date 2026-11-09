-- Identify owners by auth.uid(), allowing Kakao users without email and linked existing accounts.
-- Existing owner checks, review locks, submission validation and RLS are preserved.
create or replace function public.guard_engineer_profile_update() returns trigger language plpgsql security definer set search_path = public as $$
declare owner_id uuid;
begin
  select user_id into owner_id from public.engineers where id = new.engineer_id and status = 'approved';
  if owner_id is null or owner_id is distinct from new.user_id then raise exception '승인된 본인 프로필만 수정 요청할 수 있습니다'; end if;
  if not public.is_admin() then
    if auth.uid() is distinct from new.user_id then raise exception '본인 프로필만 수정할 수 있습니다'; end if;
    -- Account ownership remains valid across linked login providers and missing email consent.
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

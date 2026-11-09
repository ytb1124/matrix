-- Admin-only login history. Clients cannot submit identities or timestamps.
-- Existing accounts contribute only their real latest Auth sign-in, not invented history.
begin;
create table if not exists public.admin_login_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  email text,
  display_name text not null,
  signed_in_at timestamptz not null,
  source text not null check (source in ('login', 'existing_latest')),
  unique (user_id, signed_in_at)
);
create index if not exists admin_login_events_time_idx
  on public.admin_login_events (signed_in_at desc, id desc);
alter table public.admin_login_events enable row level security;
revoke all on public.admin_login_events from public, anon, authenticated;
grant select on public.admin_login_events to authenticated;
create policy "Admins read login history" on public.admin_login_events
  for select to authenticated using (public.is_admin());

create or replace function public.capture_admin_login()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.admin_users a where a.user_id = new.id) then
    insert into public.admin_login_events (user_id, email, display_name, signed_in_at, source)
    values (
      new.id, new.email,
      coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
               nullif(trim(new.raw_user_meta_data->>'name'), ''),
               nullif(new.email, ''), '관리자'),
      new.last_sign_in_at, 'login'
    ) on conflict (user_id, signed_in_at) do nothing;
  end if;
  return new;
end;
$$;
revoke all on function public.capture_admin_login() from public, anon, authenticated;
-- Auth updates this field on sign-in. Refreshing an application tab does not update it.
create trigger matrix_capture_admin_login
  after update of last_sign_in_at on auth.users
  for each row
  when (new.last_sign_in_at is not null and old.last_sign_in_at is distinct from new.last_sign_in_at)
  execute function public.capture_admin_login();

insert into public.admin_login_events (user_id, email, display_name, signed_in_at, source)
select u.id, u.email,
       coalesce(nullif(trim(u.raw_user_meta_data->>'full_name'), ''),
                nullif(trim(u.raw_user_meta_data->>'name'), ''),
                nullif(u.email, ''), '관리자'),
       u.last_sign_in_at, 'existing_latest'
from auth.users u join public.admin_users a on a.user_id = u.id
where u.last_sign_in_at is not null
on conflict (user_id, signed_in_at) do nothing;
commit;

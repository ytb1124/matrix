begin;
create table public.admin_activity (
  user_id uuid primary key references auth.users(id) on delete cascade,
  last_seen_at timestamptz not null
);
alter table public.admin_activity enable row level security;
revoke all on public.admin_activity from public, anon, authenticated;
grant select on public.admin_activity to authenticated;
create policy "Admins read administrator activity" on public.admin_activity
  for select to authenticated using (public.is_admin());

create function public.record_admin_activity()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  insert into public.admin_activity(user_id,last_seen_at) values (auth.uid(),clock_timestamp())
  on conflict(user_id) do update set last_seen_at = excluded.last_seen_at
  where admin_activity.last_seen_at < excluded.last_seen_at - interval '30 seconds';
end;
$$;
revoke all on function public.record_admin_activity() from public, anon;
grant execute on function public.record_admin_activity() to authenticated;

create function public.list_admin_activity()
returns table(user_id uuid, display_name text, email text, last_seen_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  return query select a.user_id, coalesce(nullif(a.display_name,''),u.email,'관리자'),
    u.email::text, activity.last_seen_at
    from public.admin_users a join auth.users u on u.id=a.user_id
    left join public.admin_activity activity on activity.user_id=a.user_id
    order by activity.last_seen_at desc nulls last, a.user_id;
end;
$$;
revoke all on function public.list_admin_activity() from public, anon;
grant execute on function public.list_admin_activity() to authenticated;
commit;

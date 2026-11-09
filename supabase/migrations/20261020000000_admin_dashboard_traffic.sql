-- Anonymous, aggregate page views only: no user IDs, IPs, cookies or referrers.
-- Depends on schema.sql (public.is_admin). Apply through Supabase SQL Editor.
begin;
create table if not exists public.site_daily_pageviews (
  day date primary key,
  views bigint not null default 0 check (views >= 0)
);
alter table public.site_daily_pageviews enable row level security;
revoke all on public.site_daily_pageviews from anon, authenticated;
grant select on public.site_daily_pageviews to authenticated;
drop policy if exists "Admins read site pageviews" on public.site_daily_pageviews;
create policy "Admins read site pageviews" on public.site_daily_pageviews
  for select to authenticated using (public.is_admin());

create or replace function public.record_site_pageview()
returns void language sql security definer set search_path = '' as $$
  insert into public.site_daily_pageviews (day, views)
  values ((now() at time zone 'Asia/Seoul')::date, 1)
  on conflict (day) do update set views = public.site_daily_pageviews.views + 1;
$$;
revoke all on function public.record_site_pageview() from public;
grant execute on function public.record_site_pageview() to anon, authenticated;
commit;

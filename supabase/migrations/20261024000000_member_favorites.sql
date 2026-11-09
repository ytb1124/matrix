-- Private, account-owned saved venues and engineers.
begin;

create table if not exists public.venue_favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  venue_id uuid not null references public.venues(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, venue_id)
);
create table if not exists public.engineer_favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  engineer_id uuid not null references public.engineers(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, engineer_id)
);
create index if not exists venue_favorites_venue_idx on public.venue_favorites(venue_id);
create index if not exists engineer_favorites_engineer_idx on public.engineer_favorites(engineer_id);
alter table public.venue_favorites enable row level security;
alter table public.engineer_favorites enable row level security;

revoke all on public.venue_favorites, public.engineer_favorites from public, anon, authenticated;
grant select, delete on public.venue_favorites, public.engineer_favorites to authenticated;
grant insert (user_id, venue_id) on public.venue_favorites to authenticated;
grant insert (user_id, engineer_id) on public.engineer_favorites to authenticated;
grant all on public.venue_favorites, public.engineer_favorites to service_role;

create policy venue_favorites_read_own on public.venue_favorites
  for select to authenticated using (user_id = (select auth.uid()));
create policy venue_favorites_insert_own on public.venue_favorites
  for insert to authenticated with check (
    user_id = (select auth.uid()) and exists (select 1 from public.venues v where v.id = venue_id)
  );
create policy venue_favorites_delete_own on public.venue_favorites
  for delete to authenticated using (user_id = (select auth.uid()));
create policy engineer_favorites_read_own on public.engineer_favorites
  for select to authenticated using (user_id = (select auth.uid()));
create policy engineer_favorites_insert_own on public.engineer_favorites
  for insert to authenticated with check (
    user_id = (select auth.uid()) and exists (
      select 1 from public.engineers e where e.id = engineer_id
        and e.status = 'approved' and e.is_public and e.consent_confirmed
    )
  );
-- Owners can remove a saved engineer even if that profile is later hidden.
create policy engineer_favorites_delete_own on public.engineer_favorites
  for delete to authenticated using (user_id = (select auth.uid()));

comment on table public.venue_favorites is 'Private venue bookmarks. Each member can only read and change their own rows.';
comment on table public.engineer_favorites is 'Private engineer bookmarks. Only approved, public, consenting profiles can be added.';
commit;

begin;

create table if not exists public.engineer_homepage_addresses (
  engineer_id uuid primary key references public.engineers(id) on delete cascade,
  slug text not null unique
);

alter table public.engineer_homepage_addresses enable row level security;
revoke all on public.engineer_homepage_addresses from public, anon, authenticated;
grant select on public.engineer_homepage_addresses to anon, authenticated;

drop policy if exists "Read published homepage addresses" on public.engineer_homepage_addresses;
create policy "Read published homepage addresses" on public.engineer_homepage_addresses for select to anon, authenticated
using (exists (
  select 1 from public.engineers e
  where e.id = engineer_id and e.status = 'approved' and e.is_public and e.consent_confirmed
));

create or replace function public.assign_engineer_homepage_address(profile_id uuid, profile_name text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  base_slug text;
  candidate text;
  suffix integer := 1;
begin
  if exists (select 1 from public.engineer_homepage_addresses where engineer_id = profile_id) then
    return;
  end if;

  base_slug := trim(both '-' from left(trim(both '-' from regexp_replace(
    lower(normalize(profile_name, NFKC) collate "C"), '[^a-z0-9가-힣]+', '-', 'g'
  )), 60));
  base_slug := coalesce(nullif(base_slug, ''), 'engineer');
  candidate := base_slug;

  -- Reserve existing top-level routes, locale prefixes and asset directories.
  if candidate in ('about', 'account', 'admin', 'api', 'auth', 'e', 'en', 'engineers',
    'files', 'fonts', 'icons', 'login', 'optimized-venue-images', 'resources', 'toolkit',
    'toolkit-thumbnails', 'venues') then
    candidate := base_slug || '-engineer';
  end if;

  loop
    insert into public.engineer_homepage_addresses(engineer_id, slug)
    values (profile_id, candidate) on conflict (slug) do nothing;
    if found then return; end if;
    suffix := suffix + 1;
    candidate := base_slug || '-' || suffix;
  end loop;
end $$;

create or replace function public.assign_published_engineer_homepage_address()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.assign_engineer_homepage_address(new.id, new.display_name);
  return new;
end $$;

revoke all on function public.assign_engineer_homepage_address(uuid, text),
  public.assign_published_engineer_homepage_address() from public, anon, authenticated;

create or replace trigger assign_published_engineer_homepage_address
after insert or update on public.engineers for each row
when (new.status = 'approved' and new.is_public and new.consent_confirmed)
execute function public.assign_published_engineer_homepage_address();

-- Assign existing public profiles in publication order and keep their original slugs.
do $$
declare
  profile record;
begin
  for profile in
    select id, display_name from public.engineers
    where status = 'approved' and is_public and consent_confirmed
    order by coalesce(approved_at, created_at), id
  loop
    perform public.assign_engineer_homepage_address(profile.id, profile.display_name);
  end loop;
end $$;

commit;

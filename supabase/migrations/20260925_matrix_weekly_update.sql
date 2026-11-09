-- MATRIX weekly update: venue capacity/registration/source metadata and Engineer Pool.
-- Safe to run against an existing database: all new venue columns are nullable or
-- have conservative defaults, and existing rows are never rewritten to "not registered".

do $$
begin
  create type public.registration_status as enum ('registered', 'not_registered', 'unknown', 'verification_pending');
exception when duplicate_object then null;
end
$$;

do $$
begin
  create type public.source_verification_status as enum ('official', 'online_post', 'direct', 'unknown');
exception when duplicate_object then null;
end
$$;

alter type public.source_kind add value if not exists 'on_site';

alter table public.venues add column if not exists seated_capacity integer check (seated_capacity is null or seated_capacity >= 0);
alter table public.venues add column if not exists standing_capacity integer check (standing_capacity is null or standing_capacity >= 0);
alter table public.venues add column if not exists stage_width_m numeric(6,2);
alter table public.venues add column if not exists stage_depth_m numeric(6,2);
alter table public.venues add column if not exists stage_height_m numeric(6,2);
alter table public.venues add column if not exists ceiling_height_m numeric(6,2);
alter table public.venues add column if not exists foh_position text;
alter table public.venues add column if not exists video_equipment text;
alter table public.venues add column if not exists projection_screen text;
alter table public.venues add column if not exists registration_status public.registration_status not null default 'unknown';
alter table public.venues add column if not exists registration_source text;
alter table public.venues add column if not exists registration_checked_at date;
alter table public.venues add column if not exists registration_note text;

alter table public.sources add column if not exists source_type public.source_kind;
alter table public.sources add column if not exists source_url text;
alter table public.sources add column if not exists source_title text;
alter table public.sources add column if not exists source_posted_at date;
alter table public.sources add column if not exists checked_at date;
alter table public.sources add column if not exists verification_status public.source_verification_status not null default 'unknown';
update public.sources set source_type = kind where source_type is null;
update public.sources set source_url = url where source_url is null;

create table if not exists public.engineers (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  display_name text not null,
  profile_image_url text,
  profile_image_storage_path text,
  roles text[] not null default '{}',
  activity_areas text[] not null default '{}',
  specialties text[] not null default '{}',
  bio text,
  contact_url text,
  sns_url text,
  portfolio_url text,
  consent_confirmed boolean not null default false,
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.engineer_venues (
  engineer_id uuid not null references public.engineers(id) on delete cascade,
  venue_id uuid not null references public.venues(id) on delete cascade,
  experience_note text,
  created_at timestamptz not null default now(),
  primary key (engineer_id, venue_id)
);

alter table public.engineers enable row level security;
alter table public.venue_staff add column if not exists house_engineer_available boolean;
alter table public.venue_staff add column if not exists external_engineer_allowed boolean;
alter table public.engineers add column if not exists profile_image_storage_path text;
alter table public.engineer_venues enable row level security;
drop policy if exists "Public read published engineers" on public.engineers;
create policy "Public read published engineers" on public.engineers for select using (is_public = true and consent_confirmed = true);
drop policy if exists "Public read engineer venues" on public.engineer_venues;
create policy "Public read engineer venues" on public.engineer_venues for select using (exists (select 1 from public.engineers where id = engineer_id and is_public = true and consent_confirmed = true));
drop policy if exists "Admins manage engineers" on public.engineers;
create policy "Admins manage engineers" on public.engineers for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins manage engineer venues" on public.engineer_venues;
create policy "Admins manage engineer venues" on public.engineer_venues for all using (public.is_admin()) with check (public.is_admin());

create index if not exists venues_registration_status_idx on public.venues (registration_status);
create index if not exists engineers_public_idx on public.engineers (is_public, consent_confirmed);
create index if not exists engineer_venues_venue_idx on public.engineer_venues (venue_id);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
begin
  if not exists (select 1 from pg_trigger where tgname = 'venues_touch_updated_at') then
    create trigger venues_touch_updated_at before update on public.venues
      for each row execute function public.touch_updated_at();
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'engineers_touch_updated_at') then
    create trigger engineers_touch_updated_at before update on public.engineers
      for each row execute function public.touch_updated_at();
  end if;
end
$$;

-- Keep existing uploaded venue photos readable by the public site.
insert into storage.buckets (id, name, public)
values ('venue-images', 'venue-images', true)
on conflict (id) do update set public = true;

insert into storage.buckets (id, name, public)
values ('engineer-images', 'engineer-images', true)
on conflict (id) do update set public = true;

drop policy if exists "Public read venue image objects" on storage.objects;
create policy "Public read venue image objects"
  on storage.objects for select
  using (bucket_id = 'venue-images');

drop policy if exists "Public read engineer image objects" on storage.objects;
create policy "Public read engineer image objects"
  on storage.objects for select
  using (bucket_id = 'engineer-images');
drop policy if exists "Admins upload engineer image objects" on storage.objects;
create policy "Admins upload engineer image objects"
  on storage.objects for insert
  with check (bucket_id = 'engineer-images' and public.is_admin());
drop policy if exists "Admins update engineer image objects" on storage.objects;
create policy "Admins update engineer image objects"
  on storage.objects for update
  using (bucket_id = 'engineer-images' and public.is_admin())
  with check (bucket_id = 'engineer-images' and public.is_admin());
drop policy if exists "Admins delete engineer image objects" on storage.objects;
create policy "Admins delete engineer image objects"
  on storage.objects for delete
  using (bucket_id = 'engineer-images' and public.is_admin());

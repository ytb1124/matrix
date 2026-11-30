create extension if not exists pgcrypto;

-- PostgreSQL does not support CREATE TYPE IF NOT EXISTS. Catch only the
-- duplicate-object case so a genuine enum definition error is still reported.
do $$
begin
  create type public.venue_verification_status as enum ('unverified', 'needs_review', 'verified');
exception
  when duplicate_object then null;
end
$$;

do $$
begin
  create type public.source_kind as enum ('official', 'mule', 'phone', 'social', 'on_site', 'other');
exception
  when duplicate_object then null;
end
$$;

do $$
begin
  create type public.registration_status as enum ('registered', 'not_registered', 'unknown', 'verification_pending');
exception
  when duplicate_object then null;
end
$$;

do $$
begin
  create type public.source_verification_status as enum ('official', 'online_post', 'direct', 'unknown');
exception
  when duplicate_object then null;
end
$$;

do $$
begin
  create type public.rate_day_type as enum ('weekday', 'friday', 'saturday', 'sunday', 'holiday', 'hourly', 'other');
exception
  when duplicate_object then null;
end
$$;

create table if not exists public.venues (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null unique,
  venue_type text,
  district text,
  neighborhood text,
  area_label text,
  address_display text not null,
  address_normalized text,
  nearest_station text,
  phone text,
  email text,
  official_url text,
  active_status text,
  capacity_people integer check (capacity_people is null or capacity_people > 0),
  seated_capacity integer check (seated_capacity is null or seated_capacity >= 0),
  standing_capacity integer check (standing_capacity is null or standing_capacity >= 0),
  stage_width_m numeric(6,2),
  stage_depth_m numeric(6,2),
  stage_height_m numeric(6,2),
  ceiling_height_m numeric(6,2),
  stage_size text,
  foh_position text,
  video_equipment text,
  projection_screen text,
  rental_hours text,
  tax_included boolean,
  price_notes text,
  latitude numeric(10,7) check (latitude is null or latitude between -90 and 90),
  longitude numeric(10,7) check (longitude is null or longitude between -180 and 180),
  location_verified boolean not null default false,
  geocoded_at timestamptz,
  geocoded_address text,
  address_hash text,
  verification_status public.venue_verification_status not null default 'unverified',
  last_checked_at date,
  registration_status public.registration_status not null default 'unknown',
  registration_source text,
  registration_checked_at date,
  registration_note text,
  general_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.rental_rates (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues(id) on delete cascade,
  day_type public.rate_day_type not null,
  price_krw integer check (price_krw is null or price_krw >= 0),
  audience_type text,
  valid_months smallint[],
  included_hours numeric(5,2),
  tax_included boolean,
  raw_text text not null,
  notes text,
  unique (venue_id, day_type, audience_type, valid_months, price_krw)
);

create table if not exists public.venue_staff (
  venue_id uuid primary key references public.venues(id) on delete cascade,
  sound_engineer_included boolean,
  house_engineer_available boolean,
  external_engineer_allowed boolean,
  monitor_engineer_included boolean,
  lighting_operator_included boolean,
  stage_staff_included boolean,
  included_notes text,
  extra_fee_krw integer check (extra_fee_krw is null or extra_fee_krw >= 0),
  raw_extra_fee text,
  notes text
);

create table if not exists public.audio_systems (
  venue_id uuid primary key references public.venues(id) on delete cascade,
  foh_console text,
  main_pa text,
  monitor_system text,
  stagebox text,
  channel_spec text,
  wired_mics text,
  wireless_mics text,
  di_boxes text,
  audio_notes text
);

create table if not exists public.equipment_catalog (
  id uuid primary key default gen_random_uuid(),
  category text not null,
  manufacturer text,
  model text,
  normalized_name text not null,
  unique(category, normalized_name)
);

create table if not exists public.venue_equipment (
  venue_id uuid not null references public.venues(id) on delete cascade,
  equipment_id uuid references public.equipment_catalog(id) on delete set null,
  category text not null,
  raw_description text not null,
  quantity integer check (quantity is null or quantity >= 0),
  included boolean,
  notes text,
  primary key (venue_id, category, raw_description)
);

create table if not exists public.venue_facilities (
  venue_id uuid primary key references public.venues(id) on delete cascade,
  waiting_room boolean,
  parking boolean,
  elevator boolean,
  easy_load_in boolean,
  restroom boolean,
  hvac boolean,
  accessible boolean,
  wifi boolean,
  notes text
);

create table if not exists public.sources (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues(id) on delete cascade,
  kind public.source_kind not null,
  url text,
  source_type public.source_kind,
  source_url text,
  source_title text,
  source_posted_at date,
  checked_at date,
  verification_status public.source_verification_status not null default 'unknown',
  posted_at date,
  raw_copy text,
  reliability text,
  notes text
);

create table if not exists public.verification_records (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues(id) on delete cascade,
  source_id uuid references public.sources(id) on delete set null,
  checked_at date not null,
  checked_by text,
  status public.venue_verification_status not null,
  follow_up_needed boolean,
  notes text
);

create table if not exists public.venue_images (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues(id) on delete cascade,
  storage_path text not null unique,
  public_url text not null,
  alt_text text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.venue_equipment_attachments (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues(id) on delete cascade,
  storage_path text not null unique,
  public_url text not null,
  file_name text not null,
  file_type text not null check (file_type in ('pdf', 'image')),
  mime_type text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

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

-- CREATE TABLE IF NOT EXISTS does not add columns to an older table. These
-- additions keep upgrades from earlier MATRIX schemas non-destructive. They
-- intentionally do not rewrite or delete existing rows.
alter table public.venues add column if not exists neighborhood text;
alter table public.venues add column if not exists area_label text;
alter table public.venues add column if not exists stage_size text;
alter table public.venues add column if not exists rental_hours text;
alter table public.venues add column if not exists tax_included boolean;
alter table public.venues add column if not exists price_notes text;
alter table public.venues add column if not exists location_verified boolean not null default false;
alter table public.venues add column if not exists geocoded_at timestamptz;
alter table public.venues add column if not exists geocoded_address text;
alter table public.venues add column if not exists address_hash text;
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

alter table public.venue_staff add column if not exists monitor_engineer_included boolean;
alter table public.venue_staff add column if not exists house_engineer_available boolean;
alter table public.venue_staff add column if not exists external_engineer_allowed boolean;
alter table public.engineers add column if not exists profile_image_storage_path text;
alter table public.venue_facilities add column if not exists elevator boolean;
alter table public.venue_facilities add column if not exists easy_load_in boolean;
alter table public.sources add column if not exists source_type public.source_kind;
alter table public.sources add column if not exists source_url text;
alter table public.sources add column if not exists source_title text;
alter table public.sources add column if not exists source_posted_at date;
alter table public.sources add column if not exists checked_at date;
alter table public.sources add column if not exists verification_status public.source_verification_status not null default 'unknown';
update public.sources set source_type = kind where source_type is null;
update public.sources set source_url = url where source_url is null;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$ select exists (select 1 from public.admin_users where user_id = auth.uid()) $$;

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

alter table if exists public.venues enable row level security;
alter table if exists public.rental_rates enable row level security;
alter table if exists public.venue_staff enable row level security;
alter table if exists public.audio_systems enable row level security;
alter table if exists public.equipment_catalog enable row level security;
alter table if exists public.venue_equipment enable row level security;
alter table if exists public.venue_facilities enable row level security;
alter table if exists public.sources enable row level security;
alter table if exists public.verification_records enable row level security;
alter table if exists public.venue_images enable row level security;
alter table if exists public.venue_equipment_attachments enable row level security;
alter table if exists public.admin_users enable row level security;
alter table if exists public.engineers enable row level security;
alter table if exists public.engineer_venues enable row level security;

-- Policies have no CREATE POLICY IF NOT EXISTS form. Replacing them is safe:
-- policy definitions change, but table rows are untouched.
drop policy if exists "Public read venues" on public.venues;
create policy "Public read venues" on public.venues for select using (true);
drop policy if exists "Public read rental rates" on public.rental_rates;
create policy "Public read rental rates" on public.rental_rates for select using (true);
drop policy if exists "Public read venue staff" on public.venue_staff;
create policy "Public read venue staff" on public.venue_staff for select using (true);
drop policy if exists "Public read audio systems" on public.audio_systems;
create policy "Public read audio systems" on public.audio_systems for select using (true);
drop policy if exists "Public read equipment catalog" on public.equipment_catalog;
create policy "Public read equipment catalog" on public.equipment_catalog for select using (true);
drop policy if exists "Public read venue equipment" on public.venue_equipment;
create policy "Public read venue equipment" on public.venue_equipment for select using (true);
drop policy if exists "Public read venue facilities" on public.venue_facilities;
create policy "Public read venue facilities" on public.venue_facilities for select using (true);
drop policy if exists "Public read sources" on public.sources;
create policy "Public read sources" on public.sources for select using (true);
drop policy if exists "Public read verification records" on public.verification_records;
create policy "Public read verification records" on public.verification_records for select using (true);
drop policy if exists "Public read venue images" on public.venue_images;
create policy "Public read venue images" on public.venue_images for select using (true);
drop policy if exists "Public read venue equipment attachments" on public.venue_equipment_attachments;
create policy "Public read venue equipment attachments" on public.venue_equipment_attachments for select using (true);
drop policy if exists "Admin reads own role" on public.admin_users;
create policy "Admin reads own role" on public.admin_users for select using (user_id = auth.uid());
drop policy if exists "Public read published engineers" on public.engineers;
create policy "Public read published engineers" on public.engineers for select using (is_public = true and consent_confirmed = true);
drop policy if exists "Public read engineer venues" on public.engineer_venues;
create policy "Public read engineer venues" on public.engineer_venues for select using (exists (select 1 from public.engineers where id = engineer_id and is_public = true and consent_confirmed = true));

drop policy if exists "Admins manage venues" on public.venues;
create policy "Admins manage venues" on public.venues for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins manage rental rates" on public.rental_rates;
create policy "Admins manage rental rates" on public.rental_rates for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins manage venue staff" on public.venue_staff;
create policy "Admins manage venue staff" on public.venue_staff for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins manage audio systems" on public.audio_systems;
create policy "Admins manage audio systems" on public.audio_systems for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins manage equipment catalog" on public.equipment_catalog;
create policy "Admins manage equipment catalog" on public.equipment_catalog for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins manage venue equipment" on public.venue_equipment;
create policy "Admins manage venue equipment" on public.venue_equipment for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins manage venue facilities" on public.venue_facilities;
create policy "Admins manage venue facilities" on public.venue_facilities for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins manage sources" on public.sources;
create policy "Admins manage sources" on public.sources for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins manage verification records" on public.verification_records;
create policy "Admins manage verification records" on public.verification_records for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins manage venue images" on public.venue_images;
create policy "Admins manage venue images" on public.venue_images for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins manage venue equipment attachments" on public.venue_equipment_attachments;
create policy "Admins manage venue equipment attachments" on public.venue_equipment_attachments for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins manage engineers" on public.engineers;
create policy "Admins manage engineers" on public.engineers for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins manage engineer venues" on public.engineer_venues;
create policy "Admins manage engineer venues" on public.engineer_venues for all using (public.is_admin()) with check (public.is_admin());

insert into storage.buckets (id, name, public) values ('venue-images', 'venue-images', true)
on conflict (id) do update set name = excluded.name, public = excluded.public;
insert into storage.buckets (id, name, public) values ('engineer-images', 'engineer-images', true)
on conflict (id) do update set name = excluded.name, public = excluded.public;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('venue-equipment-files', 'venue-equipment-files', true, 26214400, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update set name = excluded.name, public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "Public read venue image objects" on storage.objects;
create policy "Public read venue image objects" on storage.objects for select using (bucket_id = 'venue-images');
drop policy if exists "Admins upload venue image objects" on storage.objects;
create policy "Admins upload venue image objects" on storage.objects for insert with check (bucket_id = 'venue-images' and public.is_admin());
drop policy if exists "Admins update venue image objects" on storage.objects;
create policy "Admins update venue image objects" on storage.objects for update using (bucket_id = 'venue-images' and public.is_admin()) with check (bucket_id = 'venue-images' and public.is_admin());
drop policy if exists "Admins delete venue image objects" on storage.objects;
create policy "Admins delete venue image objects" on storage.objects for delete using (bucket_id = 'venue-images' and public.is_admin());
drop policy if exists "Public read engineer image objects" on storage.objects;
create policy "Public read engineer image objects" on storage.objects for select using (bucket_id = 'engineer-images');
drop policy if exists "Admins upload engineer image objects" on storage.objects;
create policy "Admins upload engineer image objects" on storage.objects for insert with check (bucket_id = 'engineer-images' and public.is_admin());
drop policy if exists "Admins update engineer image objects" on storage.objects;
create policy "Admins update engineer image objects" on storage.objects for update using (bucket_id = 'engineer-images' and public.is_admin()) with check (bucket_id = 'engineer-images' and public.is_admin());
drop policy if exists "Admins delete engineer image objects" on storage.objects;
create policy "Admins delete engineer image objects" on storage.objects for delete using (bucket_id = 'engineer-images' and public.is_admin());
drop policy if exists "Public read venue equipment file objects" on storage.objects;
create policy "Public read venue equipment file objects" on storage.objects for select using (bucket_id = 'venue-equipment-files');
drop policy if exists "Admins upload venue equipment file objects" on storage.objects;
create policy "Admins upload venue equipment file objects" on storage.objects for insert with check (bucket_id = 'venue-equipment-files' and public.is_admin());
drop policy if exists "Admins update venue equipment file objects" on storage.objects;
create policy "Admins update venue equipment file objects" on storage.objects for update using (bucket_id = 'venue-equipment-files' and public.is_admin()) with check (bucket_id = 'venue-equipment-files' and public.is_admin());
drop policy if exists "Admins delete venue equipment file objects" on storage.objects;
create policy "Admins delete venue equipment file objects" on storage.objects for delete using (bucket_id = 'venue-equipment-files' and public.is_admin());

create index if not exists venues_search_idx on public.venues using gin (to_tsvector('simple', coalesce(name,'') || ' ' || coalesce(area_label,'') || ' ' || coalesce(address_display,'') || ' ' || coalesce(nearest_station,'')));
create index if not exists venues_geo_idx on public.venues (latitude, longitude) where latitude is not null and longitude is not null;
create index if not exists rental_rates_filter_idx on public.rental_rates (day_type, price_krw);
create index if not exists venue_equipment_filter_idx on public.venue_equipment (category, venue_id);
create index if not exists verification_latest_idx on public.verification_records (venue_id, checked_at desc);
create index if not exists venue_images_order_idx on public.venue_images (venue_id, sort_order);
create index if not exists venue_equipment_attachments_order_idx on public.venue_equipment_attachments (venue_id, sort_order);
create index if not exists venues_registration_status_idx on public.venues (registration_status);
create index if not exists engineers_public_idx on public.engineers (is_public, consent_confirmed);
create index if not exists engineer_venues_venue_idx on public.engineer_venues (venue_id);

-- Self-service engineer registration (also available as a standalone migration).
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

-- Editor commentary and private correction submissions.
alter table public.venues add column if not exists editor_performance text;
alter table public.venues add column if not exists editor_stage_flow text;
alter table public.venues add column if not exists editor_operations text;
alter table public.venues add column if not exists editor_external_engineer text;
alter table public.venues add column if not exists editor_suitable_for text;
create table if not exists public.venue_correction_requests (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues(id) on delete cascade,
  issue text not null check (length(trim(issue)) between 5 and 2000),
  suggestion text not null check (length(trim(suggestion)) between 5 and 4000),
  evidence_url text check (evidence_url is null or (length(evidence_url) <= 2000 and evidence_url ~* '^https?://[^[:space:]]+$')),
  contact text not null check (length(trim(contact)) between 3 and 200),
  status text not null default 'pending' check (status in ('pending', 'applied', 'rejected')),
  review_note text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists venue_correction_requests_status_created_idx on public.venue_correction_requests(status, created_at desc);
alter table public.venue_correction_requests enable row level security;
drop policy if exists "Public submit venue corrections" on public.venue_correction_requests;
create policy "Public submit venue corrections" on public.venue_correction_requests for insert to anon, authenticated
  with check (status = 'pending' and review_note is null and reviewed_at is null);
drop policy if exists "Admins manage venue corrections" on public.venue_correction_requests;
create policy "Admins manage venue corrections" on public.venue_correction_requests for all to authenticated
  using (public.is_admin()) with check (public.is_admin());


-- Engineer account management (20261023010000)
begin;

-- Private operational contact, separate from the original applicant snapshot.
create table if not exists public.engineer_link_contacts (
  engineer_id uuid primary key references public.engineers(id) on delete cascade,
  email text not null check (email = lower(trim(email)) and length(email) <= 254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
create table if not exists public.engineer_link_requests (
  id uuid primary key default gen_random_uuid(),
  engineer_id uuid not null references public.engineers(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  message text not null check (length(trim(message)) between 5 and 1000),
  status text not null default 'pending' check (status in ('pending','approved','rejected','cancelled')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  review_note text
);
create unique index if not exists engineer_link_request_pending_idx
  on public.engineer_link_requests(engineer_id,user_id) where status='pending';
create index if not exists engineer_link_request_time_idx on public.engineer_link_requests(created_at desc,id);
create table if not exists public.engineer_link_events (
  id bigint generated always as identity primary key,
  engineer_id uuid not null,
  engineer_name text not null,
  actor_id uuid references auth.users(id) on delete set null,
  actor_name text not null,
  action text not null check (action in ('contact_updated','owner_linked','request_rejected')),
  user_id uuid references auth.users(id) on delete set null,
  method text,
  note text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default clock_timestamp()
);
create index if not exists engineer_link_event_time_idx on public.engineer_link_events(created_at desc,id desc);

alter table public.engineer_link_contacts enable row level security;
alter table public.engineer_link_requests enable row level security;
alter table public.engineer_link_events enable row level security;
revoke all on public.engineer_link_contacts,public.engineer_link_requests,public.engineer_link_events from public,anon,authenticated;
grant select on public.engineer_link_contacts,public.engineer_link_requests,public.engineer_link_events to authenticated;
drop policy if exists "Admins read link contacts" on public.engineer_link_contacts;
create policy "Admins read link contacts" on public.engineer_link_contacts for select to authenticated using (public.is_admin());
drop policy if exists "Owners and admins read link requests" on public.engineer_link_requests;
create policy "Owners and admins read link requests" on public.engineer_link_requests for select to authenticated using (user_id=auth.uid() or public.is_admin());
drop policy if exists "Admins read link events" on public.engineer_link_events;
create policy "Admins read link events" on public.engineer_link_events for select to authenticated using (public.is_admin());

-- Auth users/identities remain private. Only administrators can call this bounded projection.
create or replace function public.admin_account_management(p_view text default 'engineers',p_search text default '',p_filter text default 'all',p_offset integer default 0,p_limit integer default 20)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb; search_text text := lower(trim(coalesce(p_search,''))); page_limit integer := least(greatest(coalesce(p_limit,20),1),50); page_offset integer := greatest(coalesce(p_offset,0),0);
begin
  if auth.uid() is null or not public.is_admin() then raise exception '관리자 권한이 필요합니다' using errcode='42501'; end if;
  if length(search_text)>200 then raise exception '검색어가 너무 깁니다'; end if;
  if p_view='engineers' then
    with rows as (
      select e.id,e.display_name,e.slug,e.status,e.user_id as owner_id,u.email as owner_email,
        coalesce(nullif(u.raw_user_meta_data->>'name',''),nullif(u.email,''),'회원') as owner_name,
        array(select distinct i.provider from auth.identities i where i.user_id=u.id order by i.provider) as providers,
        c.email as link_email,a.email as applicant_email,
        (select count(*) from public.engineer_link_requests r where r.engineer_id=e.id and r.status='pending') as pending_requests
      from public.engineers e left join auth.users u on u.id=e.user_id
      left join public.engineer_link_contacts c on c.engineer_id=e.id
      left join public.engineer_applicant_contacts a on a.engineer_id=e.id
      where (search_text='' or position(search_text in lower(concat_ws(' ',e.display_name,e.slug,u.email,c.email,a.email)))>0)
        and (p_filter='all' or (p_filter='unlinked' and e.user_id is null) or (p_filter='linked' and e.user_id is not null))
    ), page as (select * from rows order by display_name,id offset page_offset limit page_limit)
    select jsonb_build_object('total',(select count(*) from rows),'items',coalesce((select jsonb_agg(to_jsonb(page) order by display_name,id) from page),'[]'::jsonb)) into result;
  elsif p_view='members' then
    with rows as (
      select u.id,coalesce(nullif(ad.display_name,''),nullif(u.raw_user_meta_data->>'name',''),nullif(u.email,''),'회원') as display_name,
        u.email,(u.email_confirmed_at is not null and nullif(u.email,'') is not null) as email_verified,
        array(select distinct i.provider from auth.identities i where i.user_id=u.id order by i.provider) as providers,
        (ad.user_id is not null) as is_admin,e.id as engineer_id,e.display_name as engineer_name,u.created_at,u.last_sign_in_at
      from auth.users u left join public.admin_users ad on ad.user_id=u.id left join public.engineers e on e.user_id=u.id
      where (search_text='' or position(search_text in lower(concat_ws(' ',u.email,u.id::text,ad.display_name,u.raw_user_meta_data->>'name',e.display_name)))>0)
        and (p_filter='all' or (p_filter='kakao' and exists(select 1 from auth.identities i where i.user_id=u.id and i.provider='kakao')) or (p_filter='admin' and ad.user_id is not null))
    ), page as (select * from rows order by created_at desc,id offset page_offset limit page_limit)
    select jsonb_build_object('total',(select count(*) from rows),'items',coalesce((select jsonb_agg(to_jsonb(page) order by created_at desc,id) from page),'[]'::jsonb)) into result;
  elsif p_view='requests' then
    with rows as (
      select r.*,e.display_name as engineer_name,u.email,
        coalesce(nullif(u.raw_user_meta_data->>'name',''),nullif(u.email,''),'회원') as display_name,
        array(select distinct i.provider from auth.identities i where i.user_id=u.id order by i.provider) as providers,
        c.email as link_email,a.email as applicant_email
      from public.engineer_link_requests r join public.engineers e on e.id=r.engineer_id join auth.users u on u.id=r.user_id
      left join public.engineer_link_contacts c on c.engineer_id=e.id left join public.engineer_applicant_contacts a on a.engineer_id=e.id
      where (p_filter='all' or r.status=p_filter) and (search_text='' or position(search_text in lower(concat_ws(' ',e.display_name,u.email,r.message)))>0)
    ), page as (select * from rows order by created_at desc,id offset page_offset limit page_limit)
    select jsonb_build_object('total',(select count(*) from rows),'items',coalesce((select jsonb_agg(to_jsonb(page) order by created_at desc,id) from page),'[]'::jsonb)) into result;
  elsif p_view='history' then
    with rows as (
      select h.* from public.engineer_link_events h
      where search_text='' or position(search_text in lower(concat_ws(' ',h.engineer_name,h.actor_name,h.note)))>0
    ), page as (select * from rows order by created_at desc,id desc offset page_offset limit page_limit)
    select jsonb_build_object('total',(select count(*) from rows),'items',coalesce((select jsonb_agg(to_jsonb(page) order by created_at desc,id desc) from page),'[]'::jsonb)) into result;
  else raise exception '지원하지 않는 조회입니다'; end if;
  return result;
end $$;

create or replace function public.admin_set_engineer_link_email(p_engineer_id uuid,p_email text,p_note text)
returns void language plpgsql security definer set search_path='' as $$
declare engineer_name text; old_email text; actor_name text; clean_email text := lower(trim(p_email));
begin
  if auth.uid() is null or not public.is_admin() then raise exception '관리자 권한이 필요합니다' using errcode='42501'; end if;
  if length(trim(coalesce(p_note,''))) not between 5 and 1000 then raise exception '확인 근거를 5~1000자로 입력하세요'; end if;
  if clean_email is null or length(clean_email)>254 or clean_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception '올바른 연결용 이메일을 입력하세요'; end if;
  select display_name into engineer_name from public.engineers where id=p_engineer_id for update;
  if not found then raise exception '엔지니어를 찾을 수 없습니다'; end if;
  select email into old_email from public.engineer_link_contacts where engineer_id=p_engineer_id;
  if old_email is not distinct from clean_email then return; end if;
  select coalesce(nullif(display_name,''),'관리자') into actor_name from public.admin_users where user_id=auth.uid();
  insert into public.engineer_link_contacts(engineer_id,email,updated_by) values(p_engineer_id,clean_email,auth.uid())
  on conflict(engineer_id) do update set email=excluded.email,updated_by=excluded.updated_by,updated_at=now();
  insert into public.engineer_link_events(engineer_id,engineer_name,actor_id,actor_name,action,note,details)
  values(p_engineer_id,engineer_name,auth.uid(),actor_name,'contact_updated',trim(p_note),jsonb_build_object('before',old_email,'after',clean_email));
end $$;

-- Internal helper: never changes Auth identities, administrator roles, or an existing owner.
create or replace function public.assign_engineer_account_owner(p_engineer_id uuid,p_user_id uuid,p_method text,p_note text)
returns void language plpgsql security definer set search_path='' as $$
declare profile public.engineers; member auth.users; known_email text; actor_name text;
begin
  if auth.uid() is null or not public.is_admin() then raise exception '관리자 권한이 필요합니다' using errcode='42501'; end if;
  if length(trim(coalesce(p_note,''))) not between 5 and 1000 then raise exception '본인 확인 근거를 5~1000자로 입력하세요'; end if;
  if p_method is null or p_method not in ('verified_email','existing_contact') then raise exception '본인 확인 방법을 선택하세요'; end if;
  -- Lock profile and member in a consistent order to prevent competing assignments.
  select * into profile from public.engineers where id=p_engineer_id for update;
  if not found then raise exception '엔지니어를 찾을 수 없습니다'; end if;
  if profile.user_id is not null then raise exception '이미 소유 계정이 연결된 프로필입니다. 새로고침 후 확인하세요'; end if;
  if profile.status<>'approved' then raise exception '공개 승인된 기존 프로필만 연결할 수 있습니다'; end if;
  select * into member from auth.users where id=p_user_id for update;
  if not found or member.deleted_at is not null or member.banned_until>now() then raise exception '사용 가능한 회원 계정을 선택하세요'; end if;
  if not exists(select 1 from auth.identities where user_id=p_user_id and provider='kakao') then raise exception '카카오가 연결된 회원 계정을 선택하세요'; end if;
  if exists(select 1 from public.engineers where user_id=p_user_id) then raise exception '이 회원은 이미 다른 엔지니어 프로필을 소유하고 있습니다'; end if;
  if exists(select 1 from public.engineer_profile_updates where engineer_id=p_engineer_id) then raise exception '기존 수정 요청을 먼저 확인해야 하는 프로필입니다'; end if;
  if p_method='verified_email' then
    select coalesce(c.email,a.email) into known_email from public.engineers e
      left join public.engineer_link_contacts c on c.engineer_id=e.id
      left join public.engineer_applicant_contacts a on a.engineer_id=e.id where e.id=p_engineer_id;
    if known_email is null or member.email_confirmed_at is null or lower(member.email) is distinct from lower(known_email) then raise exception '등록된 연결용 이메일과 회원의 인증된 이메일이 일치하지 않습니다'; end if;
  end if;
  select coalesce(nullif(display_name,''),'관리자') into actor_name from public.admin_users where user_id=auth.uid();
  update public.engineers set user_id=p_user_id where id=p_engineer_id;
  insert into public.engineer_link_events(engineer_id,engineer_name,actor_id,actor_name,action,user_id,method,note,details)
    values(p_engineer_id,profile.display_name,auth.uid(),actor_name,'owner_linked',p_user_id,p_method,trim(p_note),jsonb_build_object('before_owner',null,'after_owner',p_user_id,'email',member.email));
end $$;

create or replace function public.admin_link_engineer_account(p_engineer_id uuid,p_user_id uuid,p_method text,p_note text)
returns void language plpgsql security definer set search_path='' as $$
begin
  perform public.assign_engineer_account_owner(p_engineer_id,p_user_id,p_method,p_note);
  -- Resolve pending claims after a direct assignment, keeping an explanation for every applicant.
  update public.engineer_link_requests set status=case when user_id=p_user_id then 'approved' else 'rejected' end,
    reviewed_by=auth.uid(),reviewed_at=now(),review_note=case when user_id=p_user_id then trim(p_note) else '관리자가 본인 확인 후 다른 회원 계정에 연결했습니다.' end
    where engineer_id=p_engineer_id and status='pending';
end $$;

create or replace function public.request_engineer_account_link(p_engineer_id uuid,p_message text)
returns uuid language plpgsql security definer set search_path='' as $$
declare request_id uuid; owner_id uuid;
begin
  if auth.uid() is null or not exists(select 1 from auth.identities where user_id=auth.uid() and provider='kakao') then raise exception '카카오 로그인 후 요청할 수 있습니다' using errcode='42501'; end if;
  if length(trim(coalesce(p_message,''))) not between 5 and 1000 then raise exception '본인 확인에 필요한 설명을 5~1000자로 입력하세요'; end if;
  select user_id into owner_id from public.engineers where id=p_engineer_id and status='approved' and is_public and consent_confirmed for update;
  if not found or owner_id is not null then raise exception '연결 요청이 가능한 기존 프로필이 아닙니다'; end if;
  perform 1 from auth.users where id=auth.uid() for update;
  if exists(select 1 from public.engineers where user_id=auth.uid()) then raise exception '이미 내 프로필이 있습니다. 중복 계정은 관리자에게 문의하세요'; end if;
  if (select count(*) from public.engineer_link_requests where user_id=auth.uid() and status='pending')>=3 then raise exception '기존 연결 요청의 처리를 기다려 주세요'; end if;
  insert into public.engineer_link_requests(engineer_id,user_id,message) values(p_engineer_id,auth.uid(),trim(p_message))
  returning id into request_id;
  return request_id;
exception when unique_violation then raise exception '이미 검토 중인 연결 요청이 있습니다';
end $$;

create or replace function public.review_engineer_account_link(p_request_id uuid,p_approve boolean,p_method text,p_note text)
returns void language plpgsql security definer set search_path='' as $$
declare claim public.engineer_link_requests; profile_id uuid; actor_name text; engineer_name text;
begin
  if auth.uid() is null or not public.is_admin() then raise exception '관리자 권한이 필요합니다' using errcode='42501'; end if;
  if p_approve is null or length(trim(coalesce(p_note,''))) not between 5 and 1000 then raise exception '처리 사유를 5~1000자로 입력하세요'; end if;
  select engineer_id into profile_id from public.engineer_link_requests where id=p_request_id;
  if not found then raise exception '연결 요청을 찾을 수 없습니다'; end if;
  -- Same lock order as direct assignment: profile, member (in helper), requests.
  select display_name into engineer_name from public.engineers where id=profile_id for update;
  select * into claim from public.engineer_link_requests where id=p_request_id for update;
  if claim.status<>'pending' then raise exception '이미 처리된 연결 요청입니다'; end if;
  if p_approve then
    perform public.admin_link_engineer_account(claim.engineer_id,claim.user_id,p_method,p_note);
  else
    update public.engineer_link_requests set status='rejected',reviewed_by=auth.uid(),reviewed_at=now(),review_note=trim(p_note) where id=p_request_id;
    select coalesce(nullif(display_name,''),'관리자') into actor_name from public.admin_users where user_id=auth.uid();
    insert into public.engineer_link_events(engineer_id,engineer_name,actor_id,actor_name,action,user_id,note)
      values(claim.engineer_id,engineer_name,auth.uid(),actor_name,'request_rejected',claim.user_id,trim(p_note));
  end if;
end $$;

create or replace function public.cancel_engineer_account_link(p_request_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare profile_id uuid;
begin
  if auth.uid() is null then raise exception '로그인이 필요합니다' using errcode='42501'; end if;
  select engineer_id into profile_id from public.engineer_link_requests where id=p_request_id and user_id=auth.uid();
  perform 1 from public.engineers where id=profile_id for update;
  -- Read-only for everyone else; the applicant can cancel only their pending request.
  update public.engineer_link_requests set status='cancelled',reviewed_at=now(),review_note='신청자가 취소했습니다.' where id=p_request_id and user_id=auth.uid() and status='pending';
  if not found then raise exception '취소할 수 있는 본인 요청이 없습니다'; end if;
end $$;

revoke all on function public.assign_engineer_account_owner(uuid,uuid,text,text) from public,anon,authenticated;
revoke all on function public.admin_account_management(text,text,text,integer,integer),public.admin_set_engineer_link_email(uuid,text,text),public.admin_link_engineer_account(uuid,uuid,text,text),public.request_engineer_account_link(uuid,text),public.review_engineer_account_link(uuid,boolean,text,text),public.cancel_engineer_account_link(uuid) from public,anon;
grant execute on function public.admin_account_management(text,text,text,integer,integer),public.admin_set_engineer_link_email(uuid,text,text),public.admin_link_engineer_account(uuid,uuid,text,text),public.request_engineer_account_link(uuid,text),public.review_engineer_account_link(uuid,boolean,text,text),public.cancel_engineer_account_link(uuid) to authenticated;
commit;


-- Member onboarding (20261023020000)
begin;
create table if not exists public.member_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null check (nickname=trim(nickname) and nickname ~ '^[A-Za-z0-9가-힣ㄱ-ㅎㅏ-ㅣ_ ]{2,20}$'),
  roles text[] not null,
  engineer_parts text[] not null default '{}',
  artist_types text[] not null default '{}',
  instruments text[] not null default '{}',
  industry_jobs text[] not null default '{}',
  other_detail text not null default '' check(length(other_detail)<=100),
  privacy_agreed_at timestamptz not null,
  service_notice_agreed_at timestamptz not null,
  marketing_agreed_at timestamptz,
  consent_version text not null,
  completed_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists member_profiles_nickname_idx on public.member_profiles(lower(nickname));
create table if not exists public.member_consent_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  privacy_agreed boolean not null,
  service_notice_agreed boolean not null,
  marketing_agreed boolean not null,
  consent_version text not null,
  created_at timestamptz not null default clock_timestamp()
);
alter table public.member_profiles enable row level security;
alter table public.member_consent_events enable row level security;
revoke all on public.member_profiles,public.member_consent_events from public,anon,authenticated;
grant select on public.member_profiles,public.member_consent_events to authenticated;
drop policy if exists "Members and admins read member profiles" on public.member_profiles;
create policy "Members and admins read member profiles" on public.member_profiles for select to authenticated using(user_id=auth.uid() or public.is_admin());
drop policy if exists "Members and admins read member consent" on public.member_consent_events;
create policy "Members and admins read member consent" on public.member_consent_events for select to authenticated using(user_id=auth.uid() or public.is_admin());

create or replace function public.save_member_profile(p_nickname text,p_roles text[],p_engineer_parts text[],p_artist_types text[],p_instruments text[],p_industry_jobs text[],p_other_detail text,p_privacy_agreed boolean,p_service_notice_agreed boolean,p_marketing_agreed boolean,p_consent_version text,p_expected_updated_at timestamptz default null)
returns public.member_profiles language plpgsql security definer set search_path='' as $$
declare previous public.member_profiles; saved public.member_profiles; clean_name text:=regexp_replace(trim(normalize(coalesce(p_nickname,''),NFC)),' +',' ','g');
begin
  if auth.uid() is null then raise exception '로그인이 필요합니다' using errcode='42501'; end if;
  perform 1 from auth.users where id=auth.uid() and deleted_at is null and (banned_until is null or banned_until<=now()) for update;
  if not found then raise exception '사용 가능한 회원 계정이 아닙니다' using errcode='42501'; end if;
  if clean_name !~ '^[A-Za-z0-9가-힣ㄱ-ㅎㅏ-ㅣ_ ]{2,20}$' then raise exception '닉네임은 한글·영문·숫자·밑줄·공백으로 2~20자 입력해 주세요'; end if;
  if lower(clean_name)=any(array['matrix','매트릭스','관리자','운영자','admin','administrator','system']) then raise exception '서비스 운영자로 오인할 수 있는 닉네임은 사용할 수 없습니다'; end if;
  if p_roles is null or cardinality(p_roles) not between 1 and 5 or array_position(p_roles,null) is not null or not p_roles<@array['engineer','artist','industry','audience','other']::text[] then raise exception '활동 분야를 선택해 주세요'; end if;
  if p_engineer_parts is null or cardinality(p_engineer_parts)>10 or array_position(p_engineer_parts,null) is not null or not p_engineer_parts<@array['foh','monitor','system','rf','recording','lighting','video','stage','backline','other']::text[] then raise exception '엔지니어 파트를 다시 선택해 주세요'; end if;
  if p_artist_types is null or cardinality(p_artist_types)>8 or array_position(p_artist_types,null) is not null or not p_artist_types<@array['vocalist','instrumentalist','rapper','dj','producer','composer','performer','other']::text[] then raise exception '아티스트 활동을 다시 선택해 주세요'; end if;
  if p_instruments is null or cardinality(p_instruments)>11 or array_position(p_instruments,null) is not null or not p_instruments<@array['guitar','bass','drums','keyboard','percussion','strings','brass','woodwind','traditional','electronic','other']::text[] then raise exception '연주 악기를 다시 선택해 주세요'; end if;
  if p_industry_jobs is null or cardinality(p_industry_jobs)>9 or array_position(p_industry_jobs,null) is not null or not p_industry_jobs<@array['venue','planning','management','directing','stagecrew','rental','education','student','other']::text[] then raise exception '담당 업무를 다시 선택해 주세요'; end if;
  if not 'engineer'=any(p_roles) then p_engineer_parts:='{}'; elsif cardinality(p_engineer_parts)=0 then raise exception '엔지니어 파트를 선택해 주세요'; end if;
  if not 'artist'=any(p_roles) then p_artist_types:='{}'; elsif cardinality(p_artist_types)=0 then raise exception '아티스트 활동을 선택해 주세요'; end if;
  if not 'instrumentalist'=any(p_artist_types) then p_instruments:='{}'; elsif cardinality(p_instruments)=0 then raise exception '연주 악기를 선택해 주세요'; end if;
  if not 'industry'=any(p_roles) then p_industry_jobs:='{}'; elsif cardinality(p_industry_jobs)=0 then raise exception '담당 업무를 선택해 주세요'; end if;
  if length(coalesce(p_other_detail,''))>100 then raise exception '추가 소개는 100자 이내로 입력해 주세요'; end if;
  if p_privacy_agreed is distinct from true or p_service_notice_agreed is distinct from true then raise exception '필수 동의 항목을 확인해 주세요'; end if;
  if p_marketing_agreed is null or p_consent_version is distinct from '2026-10-23-v1' then raise exception '최신 동의 내용을 확인하고 다시 저장해 주세요'; end if;
  select * into previous from public.member_profiles where user_id=auth.uid() for update;
  if p_expected_updated_at is distinct from previous.updated_at then raise exception '다른 화면에서 회원 정보가 변경되었습니다. 최신 정보를 다시 불러온 뒤 저장해 주세요' using errcode='40001'; end if;
  insert into public.member_profiles(user_id,nickname,roles,engineer_parts,artist_types,instruments,industry_jobs,other_detail,privacy_agreed_at,service_notice_agreed_at,marketing_agreed_at,consent_version)
  values(auth.uid(),clean_name,array(select distinct unnest(p_roles) order by 1),array(select distinct unnest(p_engineer_parts) order by 1),array(select distinct unnest(p_artist_types) order by 1),array(select distinct unnest(p_instruments) order by 1),array(select distinct unnest(p_industry_jobs) order by 1),trim(coalesce(p_other_detail,'')),coalesce(previous.privacy_agreed_at,now()),coalesce(previous.service_notice_agreed_at,now()),case when p_marketing_agreed then coalesce(previous.marketing_agreed_at,now()) else null end,p_consent_version)
  on conflict(user_id) do update set nickname=excluded.nickname,roles=excluded.roles,engineer_parts=excluded.engineer_parts,artist_types=excluded.artist_types,instruments=excluded.instruments,industry_jobs=excluded.industry_jobs,other_detail=excluded.other_detail,privacy_agreed_at=excluded.privacy_agreed_at,service_notice_agreed_at=excluded.service_notice_agreed_at,marketing_agreed_at=excluded.marketing_agreed_at,consent_version=excluded.consent_version,updated_at=clock_timestamp()
  returning * into saved;
  if previous.user_id is null or (previous.marketing_agreed_at is not null) is distinct from p_marketing_agreed or previous.consent_version is distinct from p_consent_version then
    insert into public.member_consent_events(user_id,privacy_agreed,service_notice_agreed,marketing_agreed,consent_version) values(auth.uid(),true,true,p_marketing_agreed,p_consent_version);
  end if;
  return saved;
end $$;
revoke all on function public.save_member_profile(text,text[],text[],text[],text[],text[],text,boolean,boolean,boolean,text,timestamptz) from public,anon;
grant execute on function public.save_member_profile(text,text[],text[],text[],text[],text[],text,boolean,boolean,boolean,text,timestamptz) to authenticated;

-- Include declared member profile in the existing administrator directory.
create or replace function public.admin_account_management(p_view text default 'engineers',p_search text default '',p_filter text default 'all',p_offset integer default 0,p_limit integer default 20)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb; search_text text := lower(trim(coalesce(p_search,''))); page_limit integer := least(greatest(coalesce(p_limit,20),1),50); page_offset integer := greatest(coalesce(p_offset,0),0);
begin
  if auth.uid() is null or not public.is_admin() then raise exception '관리자 권한이 필요합니다' using errcode='42501'; end if;
  if length(search_text)>200 then raise exception '검색어가 너무 깁니다'; end if;
  if p_view='engineers' then
    with rows as (
      select e.id,e.display_name,e.slug,e.status,e.user_id as owner_id,u.email as owner_email,
        coalesce(nullif(mp.nickname,''),nullif(u.raw_user_meta_data->>'name',''),nullif(u.email,''),'회원') as owner_name,
        array(select distinct i.provider from auth.identities i where i.user_id=u.id order by i.provider) as providers,
        c.email as link_email,a.email as applicant_email,
        (select count(*) from public.engineer_link_requests r where r.engineer_id=e.id and r.status='pending') as pending_requests
      from public.engineers e left join auth.users u on u.id=e.user_id left join public.member_profiles mp on mp.user_id=u.id
      left join public.engineer_link_contacts c on c.engineer_id=e.id
      left join public.engineer_applicant_contacts a on a.engineer_id=e.id
      where (search_text='' or position(search_text in lower(concat_ws(' ',e.display_name,e.slug,u.email,c.email,a.email)))>0)
        and (p_filter='all' or (p_filter='unlinked' and e.user_id is null) or (p_filter='linked' and e.user_id is not null))
    ), page as (select * from rows order by display_name,id offset page_offset limit page_limit)
    select jsonb_build_object('total',(select count(*) from rows),'items',coalesce((select jsonb_agg(to_jsonb(page) order by display_name,id) from page),'[]'::jsonb)) into result;
  elsif p_view='members' then
    with rows as (
      select u.id,coalesce(nullif(mp.nickname,''),nullif(ad.display_name,''),nullif(u.raw_user_meta_data->>'name',''),nullif(u.email,''),'회원') as display_name,
        mp.nickname,mp.roles,mp.engineer_parts,mp.artist_types,mp.instruments,mp.industry_jobs,mp.other_detail,mp.completed_at,mp.service_notice_agreed_at,mp.marketing_agreed_at,
        u.email,(u.email_confirmed_at is not null and nullif(u.email,'') is not null) as email_verified,
        array(select distinct i.provider from auth.identities i where i.user_id=u.id order by i.provider) as providers,
        (ad.user_id is not null) as is_admin,e.id as engineer_id,e.display_name as engineer_name,u.created_at,u.last_sign_in_at
      from auth.users u left join public.member_profiles mp on mp.user_id=u.id left join public.admin_users ad on ad.user_id=u.id left join public.engineers e on e.user_id=u.id
      where (search_text='' or position(search_text in lower(concat_ws(' ',u.email,u.id::text,ad.display_name,mp.nickname,u.raw_user_meta_data->>'name',e.display_name)))>0)
        and (p_filter='all' or (p_filter='kakao' and exists(select 1 from auth.identities i where i.user_id=u.id and i.provider='kakao')) or (p_filter='admin' and ad.user_id is not null))
    ), page as (select * from rows order by created_at desc,id offset page_offset limit page_limit)
    select jsonb_build_object('total',(select count(*) from rows),'items',coalesce((select jsonb_agg(to_jsonb(page) order by created_at desc,id) from page),'[]'::jsonb)) into result;
  elsif p_view='requests' then
    with rows as (
      select r.*,e.display_name as engineer_name,u.email,
        coalesce(nullif(mp.nickname,''),nullif(u.raw_user_meta_data->>'name',''),nullif(u.email,''),'회원') as display_name,
        array(select distinct i.provider from auth.identities i where i.user_id=u.id order by i.provider) as providers,
        c.email as link_email,a.email as applicant_email
      from public.engineer_link_requests r join public.engineers e on e.id=r.engineer_id join auth.users u on u.id=r.user_id left join public.member_profiles mp on mp.user_id=u.id
      left join public.engineer_link_contacts c on c.engineer_id=e.id left join public.engineer_applicant_contacts a on a.engineer_id=e.id
      where (p_filter='all' or r.status=p_filter) and (search_text='' or position(search_text in lower(concat_ws(' ',e.display_name,u.email,r.message)))>0)
    ), page as (select * from rows order by created_at desc,id offset page_offset limit page_limit)
    select jsonb_build_object('total',(select count(*) from rows),'items',coalesce((select jsonb_agg(to_jsonb(page) order by created_at desc,id) from page),'[]'::jsonb)) into result;
  elsif p_view='history' then
    with rows as (
      select h.* from public.engineer_link_events h
      where search_text='' or position(search_text in lower(concat_ws(' ',h.engineer_name,h.actor_name,h.note)))>0
    ), page as (select * from rows order by created_at desc,id desc offset page_offset limit page_limit)
    select jsonb_build_object('total',(select count(*) from rows),'items',coalesce((select jsonb_agg(to_jsonb(page) order by created_at desc,id desc) from page),'[]'::jsonb)) into result;
  else raise exception '지원하지 않는 조회입니다'; end if;
  return result;
end $$;
commit;


-- Engineer services and career (20261023030000)
begin;
alter table public.engineers add column if not exists services jsonb not null default '[]'::jsonb;
alter table public.engineers add column if not exists career_history jsonb not null default '[]'::jsonb;

create or replace function public.validate_engineer_price(p_value jsonb,p_addon boolean default false)
returns void language plpgsql immutable set search_path='' as $$
declare kind text:=p_value->>'priceType'; amount jsonb:=p_value->'amount';
begin
  if kind is null or (kind not in ('fixed','from','quote') and not(p_addon and kind='included')) or coalesce(p_value->>'unit','') not in ('track','hour','day','project','session') then raise exception '요금 방식과 단위를 확인하세요'; end if;
  if kind in ('fixed','from') then
    if jsonb_typeof(amount) is distinct from 'number' or (p_value->>'amount') !~ '^[0-9]{1,9}$' then raise exception '요금은 원화 정수로 입력하세요'; end if;
    if (p_value->>'amount')::numeric not between 1 and 100000000 then raise exception '요금은 1원부터 1억 원까지 입력하세요'; end if;
  elsif amount is distinct from 'null'::jsonb then raise exception '협의·포함 요금의 금액은 비워 두세요'; end if;
end $$;

create or replace function public.validate_engineer_offer_data(p_services jsonb,p_career jsonb)
returns void language plpgsql immutable set search_path='' as $$
declare item jsonb; extra jsonb; event jsonb; key text; value jsonb; maximum integer; minimum integer; ids text[]:='{}'; extra_ids text[];
begin
  if jsonb_typeof(p_services) is distinct from 'array' or jsonb_array_length(p_services)>12 or octet_length(p_services::text)>131072 then raise exception '서비스는 최대 12개까지 등록할 수 있습니다'; end if;
  for item in select * from jsonb_array_elements(p_services) loop
    if jsonb_typeof(item) is distinct from 'object' or jsonb_typeof(item->'id') is distinct from 'string' or coalesce(length(trim(item->>'id')),0) not between 1 and 80 or item->>'id'=any(ids) then raise exception '서비스 ID를 확인하세요'; end if;
    ids:=array_append(ids,item->>'id');
    if jsonb_typeof(item->'title') is distinct from 'string' or length(trim(item->>'title')) not between 1 and 80 then raise exception '서비스 이름을 입력하세요'; end if;
    if coalesce(item->>'category','') not in ('mixing','mastering','recording','foh','monitor','system_tuning','rf','technician','stage','backline','other') or coalesce(item->>'mode','') not in ('remote','onsite','hybrid') or coalesce(item->>'tax','') not in ('included','excluded','discuss') then raise exception '서비스 종류·작업 방식·부가세를 확인하세요'; end if;
    if jsonb_typeof(item->'scope') is distinct from 'string' or length(item->>'scope')>1200 or jsonb_typeof(item->'requirements') is distinct from 'string' or length(item->>'requirements')>1000 then raise exception '작업 범위와 조건을 확인하세요'; end if;
    perform public.validate_engineer_price(item,false);
    if jsonb_typeof(item->'eventTypes') is distinct from 'array' or jsonb_array_length(item->'eventTypes')>6 then raise exception '공연 형태를 확인하세요'; end if;
    for event in select * from jsonb_array_elements(item->'eventTypes') loop
      if jsonb_typeof(event) is distinct from 'string' or event#>>'{}' not in ('concert','festival','corporate','tour','broadcast','other') then raise exception '공연 형태를 확인하세요'; end if;
    end loop;
    foreach key in array array['includedHours','trackLimit','revisions','turnaroundDays'] loop
      value:=item->key;
      if value is null then raise exception '서비스 기준 필드가 누락되었습니다'; end if;
      if value<>'null'::jsonb then
        if jsonb_typeof(value) is distinct from 'number' or value::text !~ '^[0-9]{1,4}$' then raise exception '서비스 기준을 정수로 입력하세요'; end if;
        maximum:=case key when 'includedHours' then 24 when 'trackLimit' then 9999 when 'revisions' then 99 else 365 end;
        minimum:=case key when 'revisions' then 0 else 1 end;
        if (value::text)::integer not between minimum and maximum then raise exception '서비스 기준 값의 범위를 확인하세요'; end if;
      end if;
    end loop;
    if jsonb_typeof(item->'addons') is distinct from 'array' or jsonb_array_length(item->'addons')>8 then raise exception '추가 조건은 서비스당 최대 8개입니다'; end if;
    extra_ids:='{}';
    for extra in select * from jsonb_array_elements(item->'addons') loop
      if jsonb_typeof(extra) is distinct from 'object' or jsonb_typeof(extra->'id') is distinct from 'string' or coalesce(length(trim(extra->>'id')),0) not between 1 and 80 or extra->>'id'=any(extra_ids) then raise exception '추가 조건 ID를 확인하세요'; end if;
      extra_ids:=array_append(extra_ids,extra->>'id');
      if coalesce(extra->>'kind','') not in ('setup','rehearsal','overtime','travel','accommodation','equipment','other') or jsonb_typeof(extra->'label') is distinct from 'string' or length(trim(extra->>'label')) not between 1 and 80 or jsonb_typeof(extra->'note') is distinct from 'string' or length(extra->>'note')>500 then raise exception '추가 조건 이름과 설명을 확인하세요'; end if;
      perform public.validate_engineer_price(extra,true);
    end loop;
  end loop;
  if jsonb_typeof(p_career) is distinct from 'array' or jsonb_array_length(p_career)>25 or octet_length(p_career::text)>131072 then raise exception '경력은 최대 25개까지 등록할 수 있습니다'; end if;
  ids:='{}';
  for item in select * from jsonb_array_elements(p_career) loop
    if jsonb_typeof(item) is distinct from 'object' or jsonb_typeof(item->'id') is distinct from 'string' or coalesce(length(trim(item->>'id')),0) not between 1 and 80 or item->>'id'=any(ids) then raise exception '경력 ID를 확인하세요'; end if;
    ids:=array_append(ids,item->>'id');
    if jsonb_typeof(item->'role') is distinct from 'string' or length(trim(item->>'role')) not between 1 and 120 or jsonb_typeof(item->'organization') is distinct from 'string' or length(item->>'organization')>120 or jsonb_typeof(item->'description') is distinct from 'string' or length(item->>'description')>1500 then raise exception '경력 역할·소속·설명을 확인하세요'; end if;
    if coalesce(item->>'type','') not in ('freelance','fulltime','contract','parttime','other') or jsonb_typeof(item->'current') is distinct from 'boolean' then raise exception '경력 형태와 활동 상태를 확인하세요'; end if;
    foreach key in array array['start','end'] loop
      if jsonb_typeof(item->key) is distinct from 'string' or ((item->>key)<>'' and (item->>key) !~ '^(19|20|21)[0-9]{2}-(0[1-9]|1[0-2])$') then raise exception '경력 날짜는 연월로 입력하세요'; end if;
    end loop;
    if ((item->>'current')::boolean and item->>'end'<>'') or (item->>'start'<>'' and item->>'end'<>'' and item->>'end'<item->>'start') then raise exception '경력 시작·종료 기간을 확인하세요'; end if;
    if jsonb_typeof(item->'url') is distinct from 'string' or length(item->>'url')>2000 or (item->>'url'<>'' and item->>'url' !~ '^https?://[^[:space:]]+$') then raise exception '경력 링크를 확인하세요'; end if;
  end loop;
end $$;

create or replace function public.guard_engineer_offer_data()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_table_name='engineers' then perform public.validate_engineer_offer_data(new.services,new.career_history);
  else
    if new.proposed ? 'services' then perform public.validate_engineer_offer_data(new.proposed->'services','[]'::jsonb); end if;
    if new.proposed ? 'career_history' then perform public.validate_engineer_offer_data('[]'::jsonb,new.proposed->'career_history'); end if;
  end if;
  return new;
end $$;
drop trigger if exists validate_engineer_offers on public.engineers;
create trigger validate_engineer_offers before insert or update on public.engineers for each row execute function public.guard_engineer_offer_data();
drop trigger if exists validate_engineer_offers on public.engineer_profile_updates;
create trigger validate_engineer_offers before insert or update on public.engineer_profile_updates for each row execute function public.guard_engineer_offer_data();
revoke all on function public.validate_engineer_price(jsonb,boolean),public.validate_engineer_offer_data(jsonb,jsonb),public.guard_engineer_offer_data() from public,anon,authenticated;

-- Preserve existing review and owner locks; approved changes include new fields.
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
    profile_image_storage_path = proposed_row.profile_image_storage_path,
    services = coalesce(proposed_row.services, engineers.services),
    career_history = coalesce(proposed_row.career_history, engineers.career_history)
  where id = p_engineer_id and user_id = request_row.user_id and status = 'approved';
  if not found then raise exception '승인된 프로필을 찾을 수 없습니다'; end if;
  update public.engineer_profile_updates set status = 'approved', rejection_reason = null where engineer_id = p_engineer_id;
end $$;
revoke all on function public.review_engineer_profile_update(uuid, boolean, text) from public;
grant execute on function public.review_engineer_profile_update(uuid, boolean, text) to authenticated;

commit;

-- Member favorites (20261024000000).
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


-- Engineer certifications (20261103000000)
begin;

alter table public.engineers add column if not exists certifications jsonb not null default '[]'::jsonb;

create or replace function public.validate_engineer_certifications(items jsonb)
returns void language plpgsql set search_path = '' as $$
declare item jsonb; acquired date;
begin
  if jsonb_typeof(items) is distinct from 'array' then raise exception '자격증 목록을 확인하세요'; end if;
  if jsonb_array_length(items) > 25 or octet_length(items::text) > 32768 then raise exception '자격증은 최대 25개까지 등록할 수 있습니다'; end if;
  for item in select * from jsonb_array_elements(items) loop
    if jsonb_typeof(item) is distinct from 'object'
      or jsonb_typeof(item->'name') is distinct from 'string'
      or length(trim(item->>'name')) not between 1 and 120
      or jsonb_typeof(item->'issuer') is distinct from 'string' or length(item->>'issuer') > 120
      or jsonb_typeof(item->'date') is distinct from 'string'
    then raise exception '자격증명과 발급기관을 확인하세요'; end if;
    if item->>'date' <> '' then
      if item->>'date' !~ '^(19|20|21)[0-9]{2}-[0-9]{2}-[0-9]{2}$' then raise exception '자격증 취득일을 확인하세요'; end if;
      begin
        acquired := (item->>'date')::date;
      exception when datetime_field_overflow or invalid_datetime_format then
        raise exception '자격증 취득일을 확인하세요';
      end;
    end if;
  end loop;
end $$;

create or replace function public.guard_engineer_certifications()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'engineers' then
    perform public.validate_engineer_certifications(new.certifications);
  elsif new.proposed ? 'certifications' then
    perform public.validate_engineer_certifications(new.proposed->'certifications');
  end if;
  return new;
end $$;
create or replace trigger validate_engineer_certifications before insert or update on public.engineers for each row execute function public.guard_engineer_certifications();
create or replace trigger validate_engineer_certifications before insert or update on public.engineer_profile_updates for each row execute function public.guard_engineer_certifications();
revoke all on function public.validate_engineer_certifications(jsonb), public.guard_engineer_certifications() from public, anon, authenticated;

-- Preserve certifications for reviews submitted before this field was introduced.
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
    profile_image_storage_path = proposed_row.profile_image_storage_path,
    services = coalesce(proposed_row.services, engineers.services),
    career_history = coalesce(proposed_row.career_history, engineers.career_history),
    certifications = coalesce(proposed_row.certifications, engineers.certifications)
  where id = p_engineer_id and user_id = request_row.user_id and status = 'approved';
  if not found then raise exception '승인된 프로필을 찾을 수 없습니다'; end if;
  update public.engineer_profile_updates set status = 'approved', rejection_reason = null where engineer_id = p_engineer_id;
end $$;
revoke all on function public.review_engineer_profile_update(uuid, boolean, text) from public;
grant execute on function public.review_engineer_profile_update(uuid, boolean, text) to authenticated;

-- Public engineer homepage addresses.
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

-- The only social login offered by MATRIX is Kakao. Reject OAuth sessions
-- with another linked social identity because AMR does not identify providers.
create or replace function public.can_publish_own_engineer_profile()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt()->'amr' @> '[{"method":"oauth"}]'::jsonb, false)
    and exists (select 1 from auth.identities where user_id = auth.uid() and provider = 'kakao')
    and not exists (
      select 1 from auth.identities
      where user_id = auth.uid() and provider not in ('kakao', 'email', 'phone')
    );
$$;

-- Approved owners publish through the RPC below. Regular table updates
-- still serve registration drafts and the administrator's existing workflow.
drop policy if exists "Engineers update own profile" on public.engineers;
create policy "Engineers update own profile" on public.engineers for update to authenticated
using (user_id = auth.uid() and status <> 'approved')
with check (user_id = auth.uid() and status <> 'approved');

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
    if old.status = 'approved' then
      if not public.can_publish_own_engineer_profile() then
        raise exception '카카오로 로그인한 후 공개 프로필을 저장해 주세요' using errcode = '42501';
      end if;
      if (new.status, new.is_public, new.consent_confirmed, new.approved_at, new.slug, new.rejection_reason)
        is distinct from (old.status, old.is_public, old.consent_confirmed, old.approved_at, old.slug, old.rejection_reason) then
        raise exception '공개 상태와 프로필 주소는 변경할 수 없습니다';
      end if;
      return new;
    end if;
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

create or replace function public.publish_own_engineer_profile(
  p_engineer_id uuid, p_profile jsonb, p_expected_updated_at timestamptz
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  current_profile public.engineers%rowtype;
  proposed public.engineers%rowtype;
begin
  if not public.can_publish_own_engineer_profile() then
    raise exception '카카오로 로그인한 후 공개 프로필을 저장해 주세요' using errcode = '42501';
  end if;

  -- Match the admin review lock order so an older pending request cannot
  -- overwrite a saved profile.
  perform 1 from public.engineer_profile_updates
    where engineer_id = p_engineer_id and user_id = auth.uid() for update;
  select * into current_profile from public.engineers
    where id = p_engineer_id and user_id = auth.uid()
      and status = 'approved' and is_public and consent_confirmed for update;
  if not found then
    raise exception '승인된 본인 공개 프로필만 저장할 수 있습니다' using errcode = '42501';
  end if;
  if current_profile.updated_at is distinct from p_expected_updated_at then
    raise exception '프로필이 최근 변경되었습니다. 새로고침 후 다시 저장해 주세요';
  end if;

  proposed := jsonb_populate_record(current_profile, p_profile);
  if nullif(btrim(proposed.display_name), '') is null
     or nullif(btrim(proposed.headline), '') is null
     or coalesce(cardinality(proposed.roles), 0) = 0 then
    raise exception '이름, 한 줄 소개, 역할을 입력해 주세요';
  end if;
  if coalesce(proposed.profile_image_url, '') !~ '^https?://[^[:space:]]+$'
     or coalesce(proposed.contact_url, '') !~* '^(https?://[^[:space:]]+|tel:[+]?[0-9]{7,15}|mailto:[^:[:space:]?@]+@[^:[:space:]?@]+[.][^:[:space:]?@]+)$'
     or coalesce(jsonb_array_length(proposed.services), 0) = 0 then
    raise exception '프로필 사진, 공개 연락처, 업무별 요금을 입력해 주세요';
  end if;

  update public.engineers set
    display_name = proposed.display_name, headline = proposed.headline, bio = proposed.bio,
    region = proposed.region, career_start_year = proposed.career_start_year,
    roles = proposed.roles, activity_areas = proposed.activity_areas, specialties = proposed.specialties,
    genres = proposed.genres, skills = proposed.skills, equipment = proposed.equipment,
    credits = proposed.credits, venue_experiences = proposed.venue_experiences, links = proposed.links,
    contact_url = proposed.contact_url, sns_url = proposed.sns_url, portfolio_url = proposed.portfolio_url,
    profile_image_url = proposed.profile_image_url, profile_image_storage_path = proposed.profile_image_storage_path,
    services = proposed.services, career_history = proposed.career_history, certifications = proposed.certifications
  where id = current_profile.id;

  delete from public.engineer_profile_updates
    where engineer_id = current_profile.id and user_id = auth.uid() and status <> 'approved';
end $$;

revoke all on function public.can_publish_own_engineer_profile(),
  public.publish_own_engineer_profile(uuid, jsonb, timestamptz) from public, anon, authenticated;
grant execute on function public.can_publish_own_engineer_profile(),
  public.publish_own_engineer_profile(uuid, jsonb, timestamptz) to authenticated;

commit;
create table public.rider_documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  document jsonb not null check (
    jsonb_typeof(document) = 'object'
    and document ? 'title'
    and jsonb_typeof(document->'title') = 'string'
    and char_length(document->>'title') <= 120
    and octet_length(document::text) <= 131072
  ),
  revision integer not null default 1,
  plot_revision integer not null default 0,
  has_plot boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.rider_document_members (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.rider_documents(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  email text not null check (char_length(email) <= 254),
  role text not null check (role in ('editor', 'viewer')),
  unique (document_id, email)
);

create table public.rider_document_plots (
  document_id uuid primary key references public.rider_documents(id) on delete cascade,
  pdf bytea not null check (octet_length(pdf) <= 5242880)
);

alter table public.rider_document_plots enable row level security;
revoke all on public.rider_document_plots from public, anon, authenticated;

create index on public.rider_document_members (user_id);
create index on public.rider_documents (owner_id);

alter table public.rider_documents enable row level security;
alter table public.rider_document_members enable row level security;
revoke all on public.rider_documents, public.rider_document_members from public, anon, authenticated;

create function public.matrix_rider_documents(
  p_action text, p_id uuid default null, p_document jsonb default null,
  p_revision integer default null, p_email text default null,
  p_role text default null, p_member_id uuid default null, p_plot text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  actor_email text;
  recipient uuid;
  access_role text;
  pdf_bytes bytea;
  item public.rider_documents%rowtype;
begin
  if actor is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select lower(u.email) into actor_email
    from auth.users u where u.id = actor and u.email_confirmed_at is not null;

  if p_action = 'list' then
    return coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', visible.id, 'title', visible.document->>'title', 'role', visible.role,
        'revision', visible.revision, 'updatedAt', visible.updated_at,
        'show', case when jsonb_typeof(visible.document->'preproduction') = 'object' then jsonb_build_object(
          'productionName', left(visible.document#>>'{preproduction,productionName}', 120),
          'date', left(visible.document->>'date', 10),
          'order', left(visible.document#>>'{preproduction,order}', 8),
          'artist', left(visible.document#>>'{preproduction,artist}', 120),
          'song', left(visible.document#>>'{preproduction,song}', 120),
          'showStart', left(visible.document#>>'{preproduction,showStart}', 5),
          'showEnd', left(visible.document#>>'{preproduction,showEnd}', 5),
          'rehearsals', (select coalesce(jsonb_agg(jsonb_build_object(
            'id', slot->>'id', 'label', left(slot->>'label', 120), 'date', left(slot->>'date', 10),
            'start', left(slot->>'start', 5), 'end', left(slot->>'end', 5)
          )), '[]'::jsonb) from (select value as slot from jsonb_array_elements(
            case when jsonb_typeof(visible.document#>'{preproduction,rehearsals}') = 'array'
              then visible.document#>'{preproduction,rehearsals}' else '[]'::jsonb end
          ) limit 20) slots),
          'contacts', (select coalesce(jsonb_agg(jsonb_build_object(
            'role', left(crew->>'role', 40), 'name', left(crew->>'name', 120)
          )), '[]'::jsonb) from (select value as crew from jsonb_array_elements(
            case when jsonb_typeof(visible.document#>'{preproduction,contacts}') = 'array'
              then visible.document#>'{preproduction,contacts}' else '[]'::jsonb end
          ) limit 20) crew_rows),
          'performers', (select coalesce(jsonb_agg(jsonb_build_object(
            'part', left(player->>'part', 120), 'name', left(player->>'name', 120),
            'mic', left(player->>'mic', 240),
            'monitorEquipment', left(player->>'monitorEquipment', 800),
            'iem', left(player->>'iem', 200), 'wedge', left(player->>'wedge', 200), 'p16', left(player->>'p16', 200),
            'backline', left(player->>'backline', 240), 'accessories', left(player->>'accessories', 240),
            'power', left(player->>'power', 240), 'mtr', left(player->>'mtr', 240),
            'monitor', left(player->>'monitor', 240), 'request', left(player->>'request', 240), 'note', left(player->>'note', 240)
          )), '[]'::jsonb) from (select value as player from jsonb_array_elements(
            case when jsonb_typeof(visible.document#>'{preproduction,performers}') = 'array'
              then visible.document#>'{preproduction,performers}' else '[]'::jsonb end
          ) limit 32) player_rows)
        ) end
      ) order by visible.updated_at desc)
      from (
        select d.*, case when d.owner_id = actor then 'owner' else m.role end as role
        from public.rider_documents d left join lateral (
          select member.role from public.rider_document_members member
          where member.document_id = d.id and member.user_id = actor
            and (member.email = actor_email or member.email = 'MX-' || actor::text)
          order by member.role
          limit 1
        ) m on true
        where d.owner_id = actor or m.role is not null
      ) visible
    ), '[]'::jsonb);
  end if;

  if p_action = 'create' then
    insert into public.rider_documents (owner_id, document) values (actor, p_document)
      returning * into item;
    access_role := 'owner';
  else
    if p_action in ('get', 'members', 'plot_get') then
      -- Hold access stable through the read, including the out-of-row PDF.
      select d.* into item from public.rider_documents d where d.id = p_id for share;
    else
      -- Serialize writes and permission changes so revocation also covers concurrent edits.
      select d.* into item from public.rider_documents d where d.id = p_id for update;
    end if;
    if not found then return null; end if;
    if item.owner_id = actor then
      access_role := 'owner';
    else
      select m.role into access_role from public.rider_document_members m
        where m.document_id = item.id and m.user_id = actor
          and (m.email = actor_email or m.email = 'MX-' || actor::text)
        order by m.role
        limit 1;
    end if;
    if access_role is null then return null; end if;

    case p_action
      when 'get' then null;
      when 'plot_get' then
        return (
          select jsonb_build_object('plotRevision', d.plot_revision, 'pdf', encode(p.pdf, 'base64'))
          from public.rider_document_plots p join public.rider_documents d on d.id = p.document_id
          where p.document_id = item.id
        );
      when 'plot_put', 'plot_remove' then
        if access_role not in ('owner', 'editor') then return null; end if;
        if item.plot_revision is distinct from p_revision then
          return jsonb_build_object('conflict', true);
        end if;
        if p_action = 'plot_put' then
          if p_plot is null or octet_length(p_plot) > 6990508 then
            raise exception 'Invalid plot PDF' using errcode = '22023';
          end if;
          pdf_bytes := decode(p_plot, 'base64');
          if octet_length(pdf_bytes) > 5242880
             or substring(pdf_bytes from 1 for 5) <> convert_to('%PDF-', 'UTF8')
             or position(convert_to('%%EOF', 'UTF8') in substring(pdf_bytes from greatest(1, octet_length(pdf_bytes) - 1023))) = 0 then
            raise exception 'Invalid plot PDF' using errcode = '22023';
          end if;
          insert into public.rider_document_plots (document_id, pdf) values (item.id, pdf_bytes)
            on conflict (document_id) do update set pdf = excluded.pdf;
        elsif item.has_plot then
          delete from public.rider_document_plots p where p.document_id = item.id;
        end if;
        update public.rider_documents d
          set plot_revision = item.plot_revision + 1, has_plot = (p_action = 'plot_put'), updated_at = now()
          where d.id = item.id returning d.* into item;
        return jsonb_build_object('plotRevision', item.plot_revision, 'hasPlot', item.has_plot);
      when 'update' then
        if access_role not in ('owner', 'editor') then return null; end if;
        if item.revision is distinct from p_revision then
          return jsonb_build_object('conflict', true);
        end if;
        update public.rider_documents d
          set document = p_document, revision = item.revision + 1, updated_at = now()
          where d.id = item.id returning d.* into item;
      when 'delete' then
        if access_role <> 'owner' then return null; end if;
        delete from public.rider_documents d where d.id = item.id;
        return 'true'::jsonb;
      when 'members' then
        if access_role <> 'owner' then return null; end if;
        return coalesce((select jsonb_agg(jsonb_build_object(
          'id', m.id, 'email', m.email, 'role', m.role
        ) order by m.email) from public.rider_document_members m where m.document_id = item.id), '[]'::jsonb);
      when 'invite' then
        if access_role <> 'owner' then return null; end if;
        p_email := lower(btrim(p_email));
        if p_email is null or char_length(p_email) > 254
          or p_role is null or p_role not in ('editor', 'viewer') then
          raise exception 'Invalid invitation' using errcode = '22023';
        end if;
        -- Keep the roster indistinguishable for registered and unknown addresses.
        -- Only the current verified account receives access.
        if p_email ~ '^mx-[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then
          select u.id into recipient from auth.users u where u.id = substr(p_email, 4)::uuid;
          p_email := 'MX-' || substr(p_email, 4);
        elsif p_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
          select u.id into recipient from auth.users u
            where lower(u.email) = p_email and u.email_confirmed_at is not null
              and (to_jsonb(u)->>'is_sso_user') is distinct from 'true';
        else
          raise exception 'Invalid invitation' using errcode = '22023';
        end if;

        if recipient is distinct from actor then
          insert into public.rider_document_members (document_id, email, role, user_id)
            values (item.id, p_email, p_role, recipient)
            on conflict (document_id, email) do update
              set role = excluded.role, user_id = excluded.user_id;
        end if;
        return 'true'::jsonb;
      when 'revoke' then
        if access_role <> 'owner' then return null; end if;
        delete from public.rider_document_members m where m.document_id = item.id and m.id = p_member_id;
        return 'true'::jsonb;
      else raise exception 'Invalid action' using errcode = '22023';
    end case;
  end if;

  return jsonb_build_object(
    'id', item.id, 'document', item.document, 'revision', item.revision,
    'updatedAt', item.updated_at, 'role', access_role,
    'plotRevision', item.plot_revision, 'hasPlot', item.has_plot
  );
end;
$$;

revoke all on function public.matrix_rider_documents(text, uuid, jsonb, integer, text, text, uuid, text)
  from public, anon, authenticated;
grant execute on function public.matrix_rider_documents(text, uuid, jsonb, integer, text, text, uuid, text)
  to authenticated;

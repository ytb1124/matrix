-- Venue sound-equipment reference files. Existing venue and image data is untouched.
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

alter table public.venue_equipment_attachments enable row level security;

drop policy if exists "Public read venue equipment attachments" on public.venue_equipment_attachments;
create policy "Public read venue equipment attachments"
  on public.venue_equipment_attachments for select using (true);

drop policy if exists "Admins manage venue equipment attachments" on public.venue_equipment_attachments;
create policy "Admins manage venue equipment attachments"
  on public.venue_equipment_attachments for all
  using (public.is_admin()) with check (public.is_admin());

create index if not exists venue_equipment_attachments_order_idx
  on public.venue_equipment_attachments (venue_id, sort_order);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'venue-equipment-files',
  'venue-equipment-files',
  true,
  26214400,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update set
  name = excluded.name,
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public read venue equipment file objects" on storage.objects;
create policy "Public read venue equipment file objects"
  on storage.objects for select using (bucket_id = 'venue-equipment-files');

drop policy if exists "Admins upload venue equipment file objects" on storage.objects;
create policy "Admins upload venue equipment file objects"
  on storage.objects for insert
  with check (bucket_id = 'venue-equipment-files' and public.is_admin());

drop policy if exists "Admins update venue equipment file objects" on storage.objects;
create policy "Admins update venue equipment file objects"
  on storage.objects for update
  using (bucket_id = 'venue-equipment-files' and public.is_admin())
  with check (bucket_id = 'venue-equipment-files' and public.is_admin());

drop policy if exists "Admins delete venue equipment file objects" on storage.objects;
create policy "Admins delete venue equipment file objects"
  on storage.objects for delete
  using (bucket_id = 'venue-equipment-files' and public.is_admin());

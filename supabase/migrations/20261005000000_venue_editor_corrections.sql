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

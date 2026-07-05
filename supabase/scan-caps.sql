-- Vytal — per-plan scan caps. Each plan generation logs a scan_event; the
-- monthly count is compared against the member's tier cap. Run in Supabase.

create table if not exists public.scan_events (
  id         uuid primary key default gen_random_uuid(),
  member_id  uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists scan_events_member_idx on public.scan_events(member_id, created_at);

alter table public.scan_events enable row level security;

drop policy if exists "Members read own scan events" on public.scan_events;
create policy "Members read own scan events" on public.scan_events
  for select using (
    member_id in (select id from public.profiles where user_id = auth.uid())
  );

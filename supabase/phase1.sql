-- FitAI Pro — Phase 1: onboarding fields + waitlist
-- Run in Supabase SQL Editor (safe to re-run).

-- New profile fields for sport goals, equipment and allergens
alter table public.profiles add column if not exists sport               text;
alter table public.profiles add column if not exists target_goal         text;
alter table public.profiles add column if not exists goal_timeframe      text;
alter table public.profiles add column if not exists available_equipment text[];
alter table public.profiles add column if not exists allergens           text[];
alter table public.profiles add column if not exists other_allergens     text;

-- Waitlist for individuals / trainers / academies early access
create table if not exists public.waitlist (
  id          uuid primary key default uuid_generate_v4(),
  name        text,
  email       text not null,
  audience    text not null default 'individuals',
  created_at  timestamptz not null default now(),
  unique (email, audience)
);

create index if not exists idx_waitlist_created_at on public.waitlist(created_at desc);

alter table public.waitlist enable row level security;

-- Only the super admin can read the waitlist. Inserts happen via the
-- service-role key in /api/waitlist, which bypasses RLS.
drop policy if exists "Super admin reads waitlist" on public.waitlist;
create policy "Super admin reads waitlist"
  on public.waitlist for select
  using (get_my_role() = 'super_admin');

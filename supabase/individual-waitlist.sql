-- Vytal Individual — private beta waitlist storage
-- Run this in your Supabase SQL Editor (safe to re-run).
--
-- This is a standalone table for the /individual consumer landing page.
-- It is intentionally separate from the existing `waitlist` table (which
-- backs the generic gyms/trainers/academies/individuals interest form) —
-- Vytal Individual collects richer profile fields (name, fitness goal,
-- current gym, country) that don't belong on that generic table.

create table if not exists public.individual_waitlist (
  id                 uuid primary key default uuid_generate_v4(),
  created_at         timestamptz not null default now(),
  first_name         text not null,
  last_name          text not null,
  email              text not null,
  fitness_goal       text not null,
  current_gym        text,
  country            text not null,
  marketing_consent  boolean not null default false,
  source             text not null default 'individual_page',
  ip_address         text,
  user_agent         text,
  status             text not null default 'waiting' check (status in ('waiting', 'invited', 'converted', 'declined'))
);

-- One entry per email — the API treats a duplicate submission as a
-- no-op success rather than an error.
create unique index if not exists idx_individual_waitlist_email on public.individual_waitlist (lower(email));
create index if not exists idx_individual_waitlist_created_at on public.individual_waitlist (created_at desc);
create index if not exists idx_individual_waitlist_status on public.individual_waitlist (status);

alter table public.individual_waitlist enable row level security;

-- No public policies: public users (anon/authenticated via the client-side
-- key) cannot read, insert, update, or delete rows. The
-- /api/individual-waitlist route writes with the service-role key, which
-- bypasses RLS entirely. Only the super admin can read/manage the list.
drop policy if exists "Super admin manages individual waitlist" on public.individual_waitlist;
create policy "Super admin manages individual waitlist"
  on public.individual_waitlist for all
  using (get_my_role() = 'super_admin');

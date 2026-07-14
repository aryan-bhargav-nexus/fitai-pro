-- FitAI Pro — Book a Demo lead storage
-- Run this in your Supabase SQL Editor (safe to re-run).

create table if not exists public.demo_requests (
  id                 uuid primary key default uuid_generate_v4(),
  name               text not null,
  email              text not null,
  gym_name           text not null,
  member_count       text not null,
  role               text,
  phone              text,
  current_software   text,
  message            text,
  status             text not null default 'new' check (status in ('new', 'contacted', 'converted', 'closed')),
  notified_at        timestamptz,
  created_at         timestamptz not null default now()
);

create index if not exists idx_demo_requests_created_at on public.demo_requests(created_at desc);
create index if not exists idx_demo_requests_status on public.demo_requests(status);

alter table public.demo_requests enable row level security;

-- No public policies: public users (anon/authenticated via the client-side
-- key) cannot read, insert, update, or delete leads. The /api/book-demo
-- route writes with the service-role key, which bypasses RLS entirely.
-- Only the super admin can read/manage stored leads.
drop policy if exists "Super admin manages demo requests" on public.demo_requests;
create policy "Super admin manages demo requests"
  on public.demo_requests for all
  using (get_my_role() = 'super_admin');

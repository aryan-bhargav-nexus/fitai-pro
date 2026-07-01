-- FitAI Pro — Error / Alert logging
-- Run this in your Supabase SQL Editor (safe to re-run).

create table if not exists public.error_logs (
  id          uuid primary key default uuid_generate_v4(),
  source      text not null,
  message     text not null,
  severity    text not null default 'error' check (severity in ('warning', 'error', 'critical')),
  context     jsonb,
  resolved    boolean not null default false,
  created_at  timestamptz not null default now()
);

create index if not exists idx_error_logs_created_at on public.error_logs(created_at desc);
create index if not exists idx_error_logs_severity on public.error_logs(severity);

alter table public.error_logs enable row level security;

-- Only the super admin can read/manage error logs.
-- (Inserts happen via the service-role key in the API, which bypasses RLS.)
drop policy if exists "Super admin manages error logs" on public.error_logs;
create policy "Super admin manages error logs"
  on public.error_logs for all
  using (get_my_role() = 'super_admin');

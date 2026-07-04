-- Vytal — audience / organisation types (shared-core engine)
-- Run in Supabase SQL Editor (safe to re-run).

-- Organisations (the `gyms` table) can be a gym, a sports academy, or a private trainer.
alter table public.gyms add column if not exists type text not null default 'gym';

-- Each profile carries its audience so onboarding + dashboards can adapt.
-- gym | academy | trainer | individual
alter table public.profiles add column if not exists audience text not null default 'gym';

-- Academy-specific athlete fields
alter table public.profiles add column if not exists position         text;
alter table public.profiles add column if not exists team_name        text;
alter table public.profiles add column if not exists competition_date text;

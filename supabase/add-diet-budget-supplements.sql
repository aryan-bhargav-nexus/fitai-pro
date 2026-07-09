-- Adds monthly diet budget + supplement preference to member profiles.
-- Run this in the Supabase SQL editor BEFORE deploying the onboarding changes,
-- otherwise saving the onboarding form will fail on the missing columns.

alter table public.profiles
  add column if not exists diet_budget integer default 3000,
  add column if not exists supplements_ok boolean;

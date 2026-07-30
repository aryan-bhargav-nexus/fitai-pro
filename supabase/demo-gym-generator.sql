-- Vytal — Developer Demo Gym Generator: tagging support.
-- NOT auto-applied — run by hand in the Supabase SQL Editor, after review,
-- same convention as every other file in this directory.
--
-- Purely additive: two nullable-defaulted boolean columns plus their
-- indexes. Zero changes to any existing column, constraint, trigger or RLS
-- policy — every existing row simply gets is_demo = false.
--
-- Why two flags, not one:
--   - profiles.is_demo is the ONLY thing the generator's cleanup tool ever
--     trusts. A demo member can be generated into a real, existing gym (a
--     developer wants to demo the tool inside a real customer's gym without
--     creating a throwaway one) — cleanup must be able to remove exactly
--     that member without touching the gym or any other member in it.
--   - gyms.is_demo is purely organizational: it marks a gym the generator
--     itself created (so the picker can default to "your demo gyms" and a
--     fully-synthetic, now-empty gym can optionally be removed too), never
--     used to decide what to delete.
alter table public.gyms add column if not exists is_demo boolean not null default false;
alter table public.profiles add column if not exists is_demo boolean not null default false;

comment on column public.gyms.is_demo is 'True only for gyms created BY the Developer Demo Gym Generator. Organizational only (picker default) — cleanup keys off profiles.is_demo, never this column.';
comment on column public.profiles.is_demo is 'True only for member profiles created BY the Developer Demo Gym Generator. This is the SOLE boundary the generator''s cleanup tool trusts — it never deletes a row where this is false, regardless of which gym the row belongs to.';

-- Cleanup and gym-scoped rebuild/listing both filter on these — index both.
create index if not exists idx_gyms_is_demo on public.gyms (is_demo) where is_demo = true;
create index if not exists idx_profiles_is_demo_gym on public.profiles (gym_id, is_demo) where is_demo = true;

-- Read-only sanity check to run AFTER applying this file:
--   select count(*) from public.gyms where is_demo = true;      -- expect 0
--   select count(*) from public.profiles where is_demo = true;  -- expect 0

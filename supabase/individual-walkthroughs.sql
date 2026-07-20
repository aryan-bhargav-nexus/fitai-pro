-- Vytal Individual — Phase 5 Part 11: walkthrough state, user-owned.
--
-- Purely additive, nullable-safe columns on the existing shared `profiles`
-- table — no new table, no RLS change needed (profiles' existing RLS already
-- scopes every row to its own user_id). Preferring authenticated,
-- user-owned state over localStorage-only (Phase 5 Part 11) gives a person
-- the same "already seen this" experience across devices, and survives a
-- cleared browser.
--
-- Two independent flags because the two walkthroughs have independent
-- lifecycles: the PWA/"Add to Home Screen" walkthrough is meant to trigger
-- once, at true entitlement/trial activation (Phase 6 — see
-- lib/individual/pwaWalkthrough.ts's shouldShowPwaWalkthrough for the
-- documented trigger boundary Phase 6 will move); the product walkthrough
-- triggers once, at first reaching the Individual app shell. Both are
-- independently replayable from Settings (Phase 5 Part 15) without touching
-- the other, and replaying either must never reset subscription/trial state
-- (Phase 5 Part 11/12) — these columns are never read by any billing/trial
-- logic.
alter table public.profiles
  add column if not exists pwa_walkthrough_seen boolean not null default false,
  add column if not exists product_walkthrough_seen boolean not null default false;

comment on column public.profiles.pwa_walkthrough_seen is 'Vytal Individual — has this person been shown the "Add to Home Screen" walkthrough at least once. Never read by billing/trial/entitlement logic.';
comment on column public.profiles.product_walkthrough_seen is 'Vytal Individual — has this person been shown the full product walkthrough at least once. Never read by billing/trial/entitlement logic.';

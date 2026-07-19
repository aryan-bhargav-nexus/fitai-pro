-- Vytal Individual — Phase 2: non-BCA baseline fields.
--
-- Purely additive, nullable columns on the existing shared `profiles` table
-- — no new table, no change to any existing column, no RLS change needed
-- (profiles' existing RLS already scopes every row to its own user_id).
--
-- height_cm / weight_kg here are the person's *self-reported* baseline,
-- distinct from inbody_reports.weight_kg, which is a *measured* BCA reading.
-- The two are intentionally different columns on different tables so the
-- product can always tell "what the user told us" from "what a scan
-- measured" — never conflate the two (Phase 2 Part 5).
--
-- body_type is a self-described, non-clinical build descriptor — never a
-- substitute for measured body composition, never used to infer body-fat %,
-- muscle mass, or any BCA-equivalent metric (Phase 2 Part 5).
alter table public.profiles
  add column if not exists height_cm numeric(5,1),
  add column if not exists weight_kg numeric(5,2),
  add column if not exists body_type text check (body_type in ('leaner', 'athletic', 'fuller', 'prefer_not_to_say'));

comment on column public.profiles.height_cm is 'Self-reported height in cm — Vytal Individual baseline, not a BCA measurement.';
comment on column public.profiles.weight_kg is 'Self-reported weight in kg — Vytal Individual baseline, not a BCA measurement.';
comment on column public.profiles.body_type is 'Self-described build (leaner/athletic/fuller/prefer_not_to_say) — a respectful visual/body-build descriptor only, never a proxy for measured body composition.';

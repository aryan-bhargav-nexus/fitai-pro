-- PROPOSED — NOT APPLIED. Session 2, Part 1 (Vytal Score repair).
--
-- lib/services/score.ts's calculateVytalScore now reports, per component,
-- whether there was enough data to judge it (`available`) — an unavailable
-- component is excluded from the weighted total, never silently treated as
-- a 0. `total_score` in vytal_score_cache is computed correctly today
-- because that renormalization happens BEFORE the cache write. The one gap:
-- vytal_score_cache's per-component columns are `integer not null default 0`
-- (supabase/phase2-attendance.sql), so a cache ROW cannot itself distinguish
-- "genuinely scored 0" from "was unavailable when cached." Nothing in this
-- codebase reads per-component availability back out of the cache today —
-- only `total_score` is consumed by any UI — so this is a real but narrow
-- gap, not a launch blocker.
--
-- This migration is NOT applied. It is additive-only (new nullable
-- columns, existing rows get NULL = "unknown," never backfilled with a
-- guess) and would let a future cache read distinguish the two cases
-- without recomputing. Apply only when/if a UI actually needs to render
-- "no data yet" for an individual component (e.g. a Vytal Score breakdown
-- view), not before.

alter table public.vytal_score_cache
  add column if not exists attendance_available boolean,
  add column if not exists progress_available    boolean,
  add column if not exists nutrition_available    boolean,
  add column if not exists workout_available      boolean,
  add column if not exists checkins_available     boolean;

comment on column public.vytal_score_cache.attendance_available is 'Whether the attendance component had enough data to be judged when this row was computed. NULL for rows written before this column existed.';
comment on column public.vytal_score_cache.progress_available is 'Whether the progress (BCA) component had enough data to be judged when this row was computed.';
comment on column public.vytal_score_cache.nutrition_available is 'Whether the nutrition component had enough data to be judged when this row was computed.';
comment on column public.vytal_score_cache.workout_available is 'Whether the workout component had enough data to be judged when this row was computed.';
comment on column public.vytal_score_cache.checkins_available is 'Whether the check-in consistency component had enough data to be judged when this row was computed.';

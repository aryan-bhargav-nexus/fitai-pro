-- Vytal Phase 2: Weekly Member Check-Ins
-- Run in Supabase SQL Editor AFTER supabase/phase5-events-state.sql.
-- Additive only — no columns or tables from Phase 1 are dropped or renamed;
-- no historical data is fabricated. Idempotent: safe to re-run.

-- ============================================================
-- 1. weekly_checkins — one row per check-in CYCLE.
--    started_at/completed_at ARE the state machine (no separate status
--    column): no row + not eligible yet = NOT_AVAILABLE; no row + eligible =
--    AVAILABLE (a virtual/computed state, nothing to store); row with
--    completed_at null = STARTED; row with completed_at set = COMPLETED.
--    The 5 core dimensions are flat columns (fixed cardinality, always
--    present together once completed) — NOT pushed into the responses
--    table, which is reserved for the genuinely variable adaptive
--    follow-up set. Both the raw 1-5 answer and a normalized 0-100 score
--    are stored per dimension so a future change to normalization rules
--    can never silently reinterpret history.
-- ============================================================

create table if not exists public.weekly_checkins (
  id            uuid primary key default gen_random_uuid(),
  gym_id        uuid references public.gyms(id) on delete set null,
  member_id     uuid not null references public.profiles(id) on delete cascade,

  started_at    timestamptz not null default now(),
  completed_at  timestamptz,

  energy_raw               smallint check (energy_raw between 1 and 5),
  energy_score              smallint check (energy_score between 0 and 100),
  recovery_raw              smallint check (recovery_raw between 1 and 5),
  recovery_score             smallint check (recovery_score between 0 and 100),
  soreness_raw              smallint check (soreness_raw between 1 and 5),
  soreness_score             smallint check (soreness_score between 0 and 100),
  workout_difficulty_raw    smallint check (workout_difficulty_raw between 1 and 5),
  workout_difficulty_score  smallint check (workout_difficulty_score between 0 and 100),
  nutrition_adherence_raw   smallint check (nutrition_adherence_raw between 1 and 5),
  nutrition_adherence_score smallint check (nutrition_adherence_score between 0 and 100),

  optional_note text check (char_length(optional_note) <= 500),

  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- One in-progress check-in per member — the entire duplicate-start /
-- refresh / multi-device protection lives in this single index, the same
-- pattern already used by plans_one_current_per_member and the pre-Phase-1
-- attendance daily-dedup index.
create unique index if not exists weekly_checkins_one_in_progress_per_member
  on public.weekly_checkins (member_id) where completed_at is null;

create index if not exists idx_weekly_checkins_member_completed
  on public.weekly_checkins (member_id, completed_at desc);
create index if not exists idx_weekly_checkins_gym_completed
  on public.weekly_checkins (gym_id, completed_at desc);

drop trigger if exists trg_weekly_checkins_updated_at on public.weekly_checkins;
create trigger trg_weekly_checkins_updated_at
  before update on public.weekly_checkins
  for each row execute function public.set_updated_at(); -- reuses the Phase 1 function from phase5-events-state.sql

alter table public.weekly_checkins enable row level security;

drop policy if exists "Members can view own checkins" on public.weekly_checkins;
create policy "Members can view own checkins"
  on public.weekly_checkins for select
  using (member_id = get_my_profile_id());

drop policy if exists "Gym staff can view their gym checkins" on public.weekly_checkins;
create policy "Gym staff can view their gym checkins"
  on public.weekly_checkins for select
  using (get_my_role() in ('gym_owner', 'trainer') and gym_id = get_my_gym_id());

drop policy if exists "Super admin full access on weekly_checkins" on public.weekly_checkins;
create policy "Super admin full access on weekly_checkins"
  on public.weekly_checkins for all
  using (get_my_role() = 'super_admin');

-- No client insert/update/delete policy, intentionally: writes only happen
-- via the service role from app/api/checkins/* — same as member_events and
-- member_state. No new SECURITY DEFINER RPC is introduced in this migration
-- (Phase 1's create_current_plan() review found that any such function is
-- exposed as a directly browser-callable RPC by default and needs an
-- explicit REVOKE; simplest is to not add one unless genuinely needed, and
-- start/complete here are single-row writes with no cross-row atomicity
-- requirement, so a plain service-role UPDATE/INSERT is sufficient).

-- ============================================================
-- 2. weekly_checkin_responses — ONLY adaptive follow-up answers.
--    The 5 core answers are NOT duplicated here (they're the flat columns
--    above) — this table exists specifically for the variable,
--    rules-triggered question set that doesn't have a fixed schema.
-- ============================================================

create table if not exists public.weekly_checkin_responses (
  id                uuid primary key default gen_random_uuid(),
  checkin_id        uuid not null references public.weekly_checkins(id) on delete cascade,
  gym_id            uuid references public.gyms(id) on delete set null,
  member_id         uuid not null references public.profiles(id) on delete cascade,

  question_key      text not null,
  question_type     text not null check (question_type in ('multiple_choice', 'scale')),
  question_text     text not null, -- snapshot at answer time — follow-up wording is rules/AI-generated and must be preserved verbatim, unlike the 5 stable core questions
  answer_value      text not null,
  normalized_value  smallint check (normalized_value is null or normalized_value between 0 and 100),
  response_metadata jsonb, -- e.g. {"triggered_by": "energy", "rule": "low_energy"} — small, reference-only, matches Phase 1 payload-minimization principle

  created_at        timestamptz not null default now()
);

create index if not exists idx_checkin_responses_checkin
  on public.weekly_checkin_responses (checkin_id);
create index if not exists idx_checkin_responses_member
  on public.weekly_checkin_responses (member_id, created_at desc);

alter table public.weekly_checkin_responses enable row level security;

drop policy if exists "Members can view own checkin responses" on public.weekly_checkin_responses;
create policy "Members can view own checkin responses"
  on public.weekly_checkin_responses for select
  using (member_id = get_my_profile_id());

drop policy if exists "Gym staff can view their gym checkin responses" on public.weekly_checkin_responses;
create policy "Gym staff can view their gym checkin responses"
  on public.weekly_checkin_responses for select
  using (get_my_role() in ('gym_owner', 'trainer') and gym_id = get_my_gym_id());

drop policy if exists "Super admin full access on weekly_checkin_responses" on public.weekly_checkin_responses;
create policy "Super admin full access on weekly_checkin_responses"
  on public.weekly_checkin_responses for all
  using (get_my_role() = 'super_admin');

-- ============================================================
-- 3. member_state additions — compact, typed, derived-only feedback state.
--    3 new columns, not 7: last_checkin_at/next_checkin_due_at are flat
--    because eligibility queries and dashboard sorting need them directly
--    filterable; the 5 latest scores are bundled into one small JSONB
--    column because they are always read and written together as a unit.
-- ============================================================

alter table public.member_state
  add column if not exists last_checkin_at      timestamptz,
  add column if not exists next_checkin_due_at   timestamptz,
  add column if not exists recent_feedback       jsonb;

-- No backfill of recent_feedback for existing members: no weekly_checkins
-- rows exist yet anywhere (this is a brand-new table), so there is nothing
-- authoritative to derive it from. Existing member_state rows simply keep
-- these three columns null until their first real check-in — consistent
-- with "do not fabricate historical check-ins" (Part 33).

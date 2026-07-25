-- Vytal — Workout Logging: database + RLS foundation (Phase 2B).
-- NOT auto-applied — run by hand in the Supabase SQL Editor, after review.
-- Additive only: three brand-new tables, zero changes to any existing
-- table/function/trigger. Existing users with plans and zero workout
-- sessions remain completely valid — nothing here requires or performs a
-- backfill (see the header of Part 19 in the Phase 2B report for why one
-- isn't possible or needed).
--
-- Three concepts stay separate, per the approved Phase 2A architecture:
--   1. PRESCRIPTION — what Vytal told the user to perform (lives in `plans`,
--      untouched by this file).
--   2. PERFORMANCE — what the user actually performed (workout_sessions /
--      workout_session_exercises / workout_sets, defined below).
--   3. INTELLIGENCE — what Vytal later learns from performance (Weekly
--      Intelligence; explicitly NOT built in this phase — no event
--      definitions, no member_state changes, no derived-metric columns).
--
-- Ownership key throughout: member_id -> profiles(id), NEVER auth.users.id
-- directly — matching every existing member-owned table in this codebase
-- (plans, plan_versions, member_events, vyra_memory, vyra_plan_edits,
-- individual_checkins). One auth identity can own more than one profiles
-- row (one per product-context audience, see multi-product-identity.sql),
-- so a workout session belongs to exactly ONE of those rows, never to the
-- auth identity directly.

-- ============================================================
-- PART 1 — workout_sessions
-- ============================================================
-- One row per practical workout attempt. plan_id/plan_version_id are
-- DELIBERATELY informational-only historical pointers — nothing in this
-- schema (and nothing that will be built in Phase 2C) ever re-reads a
-- session's plan to reconstruct what was prescribed. That's what
-- workout_session_exercises.prescription (Part 2) is for. This is what
-- makes a session immune to a later plan regeneration or VYRA exercise
-- substitution: once created, a session has no live dependency on `plans`
-- at all.
create table if not exists public.workout_sessions (
  id                 uuid primary key default gen_random_uuid(),

  -- Ownership. Cascades with the owning profile, exactly like plans/
  -- plan_versions/member_events/vyra_memory/individual_checkins — if a
  -- profile is deleted, its own workout history goes with it; nothing is
  -- ever orphaned.
  member_id          uuid not null references public.profiles(id) on delete cascade,

  -- Denormalized from profiles.gym_id at creation time (Phase 2C's job),
  -- mirroring member_events.gym_id's exact convention: nullable, set null
  -- on gym deletion (a member's own performance history is theirs, not the
  -- gym's — a gym being deleted must never cascade-delete a person's own
  -- logs).
  gym_id             uuid references public.gyms(id) on delete set null,

  -- Informational historical pointers only (see header comment above).
  -- plans/plan_versions rows are essentially never hard-deleted in this
  -- codebase (plans.is_current just flips) — set null defensively so a
  -- session's own row is never destroyed as a side effect even if that
  -- ever changed.
  plan_id            uuid references public.plans(id) on delete set null,
  plan_version_id    uuid references public.plan_versions(id) on delete set null,

  -- Denormalized copy of the owning profile's audience at creation time —
  -- same rationale as gym_id: avoids a join for the common "my Individual
  -- sessions" / "my Gym sessions" query shape. Scoped to the two audiences
  -- this feature actually supports per the approved Phase 2A architecture;
  -- academy/trainer profiles are out of scope for V1 workout logging, not
  -- an oversight (profiles.audience itself has no DB-level CHECK and
  -- conceptually allows 4 values — see audience-types.sql — this
  -- constraint is intentionally narrower than its source column).
  audience           text not null check (audience in ('individual', 'gym')),

  -- The plan's own `day.day` label, copied verbatim at session-start time.
  -- Free text, not an enum: Gym/legacy plans and individual_v1 plans use
  -- inconsistent day labels ("Monday" vs "Day 1" vs a custom name), and
  -- this must faithfully preserve whatever the person actually saw.
  source_day_label   text not null,

  -- Only meaningful for individual_v1 plans (Split A/B). Null for Gym/
  -- legacy sessions, which have no split concept at all.
  source_split       text check (source_split in ('split_a', 'split_b')),

  status             text not null default 'in_progress'
                     check (status in ('in_progress', 'completed', 'abandoned')),

  started_at         timestamptz not null default now(),
  completed_at       timestamptz,
  abandoned_at       timestamptz,
  -- Bumped by the service layer (Phase 2C) on every set logged / exercise
  -- touched. Not derived from updated_at (which also moves on unrelated
  -- metadata changes) — this is specifically "did the PERSON do anything in
  -- this workout recently," useful later for surfacing a stale in-progress
  -- session ("still working out?") without needing a new column then.
  last_activity_at   timestamptz not null default now(),

  notes              text,

  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

comment on table public.workout_sessions is 'Vytal — Phase 2B. One row per workout attempt (Individual or Gym). member_id is the sole ownership boundary; plan_id/plan_version_id are historical pointers only, never re-read to render a session — see workout_session_exercises.prescription for the actual immutable snapshot.';
comment on column public.workout_sessions.plan_id is 'Informational only. A session''s prescription is fully captured in workout_session_exercises.prescription at creation time — this column is never joined against to determine what to display.';
comment on column public.workout_sessions.audience is 'Denormalized copy of profiles.audience at session-creation time. Constrained to (individual, gym) — the two audiences this phase supports; not the full domain profiles.audience itself allows.';

-- ------------------------------------------------------------
-- Active-session invariant — enforced at the DATABASE level, not just in
-- application code. At most one in_progress session per member, at any
-- time. This single constraint is what makes double-tapping "Start
-- Workout," a page refresh mid-workout, two browser tabs, and a retried
-- network request all safe: whichever of those actually reaches the
-- database first wins, and every other attempt either fails the unique
-- check (if inserting a second row) or — per Phase 2C's design — is
-- expected to look up and resume the existing row instead of retrying a
-- blind insert. Same idiom already proven twice in this codebase:
-- plans_one_current_per_member (phase5-events-state.sql) and
-- weekly_checkins' one-in-progress-per-member partial unique index
-- (phase6-weekly-checkins.sql) — this is not a new or unverified Postgres
-- pattern in this project.
-- ------------------------------------------------------------
create unique index if not exists workout_sessions_one_in_progress_per_member
  on public.workout_sessions (member_id)
  where status = 'in_progress';

-- ------------------------------------------------------------
-- Indexes. UNIQUE constraints already create their own backing index —
-- checked below (Part 4/6) so nothing here duplicates one.
-- ------------------------------------------------------------
-- "My workout history, most recent first" — the core history-list query
-- shape (Phase 2A Part 18). Nothing else covers started_at.
create index if not exists idx_workout_sessions_member_started_at
  on public.workout_sessions (member_id, started_at desc);

-- "My sessions filtered by an arbitrary status" (e.g. abandoned/completed
-- counts) — NOT covered by the partial unique index above, which only
-- indexes status='in_progress' rows and can't serve a lookup for any other
-- status value.
create index if not exists idx_workout_sessions_member_status
  on public.workout_sessions (member_id, status);

-- Future authorized Gym analytics (explicitly not built in this phase —
-- see Part 13 of the Phase 2B report). Partial: gym_id is null for every
-- Individual session, so indexing only the rows that can ever be queried
-- this way keeps the index small and matches the member_events.gym_id
-- convention this column already denormalizes from.
create index if not exists idx_workout_sessions_gym_started_at
  on public.workout_sessions (gym_id, started_at desc)
  where gym_id is not null;

alter table public.workout_sessions enable row level security;

-- ------------------------------------------------------------
-- RLS — multi-profile-safe ownership. CRITICAL: this deliberately does NOT
-- use get_my_profile_id() (the singular, is_primary-ordered resolver) —
-- Phase 2A identified that a dual-context person's Individual and Gym
-- profiles rows are BOTH legitimately theirs, and get_my_profile_id()
-- would silently resolve to only their PRIMARY row, wrongly denying access
-- to workout sessions owned by their non-primary context. Instead this
-- matches the exact subquery form already used by vyra_memory/
-- vyra_plan_edits (individual-vyra.sql) for identically-shaped tables:
-- `member_id in (select id from profiles where user_id = auth.uid())` —
-- correct regardless of which (if either) of the caller's own rows is
-- primary, and regardless of how many product contexts they have.
--
-- No gym-staff/trainer read policy and no super_admin override policy —
-- matching the newest, most directly analogous precedent in this codebase
-- (vyra_memory / vyra_plan_edits / individual_checkins, none of which grant
-- gym-staff or super_admin access), and matching Part 11's explicit
-- instruction that Gym trainer/owner access is a later, separate,
-- explicitly-authorized feature — not automatic just because gym_id is
-- denormalized onto this table for future use.
-- ------------------------------------------------------------
drop policy if exists "Members can view own workout sessions" on public.workout_sessions;
create policy "Members can view own workout sessions"
  on public.workout_sessions for select
  using (member_id in (select id from public.profiles where user_id = auth.uid()));

drop policy if exists "Members can create own workout sessions" on public.workout_sessions;
create policy "Members can create own workout sessions"
  on public.workout_sessions for insert
  with check (member_id in (select id from public.profiles where user_id = auth.uid()));

drop policy if exists "Members can update own workout sessions" on public.workout_sessions;
create policy "Members can update own workout sessions"
  on public.workout_sessions for update
  using (member_id in (select id from public.profiles where user_id = auth.uid()))
  with check (member_id in (select id from public.profiles where user_id = auth.uid()));

-- No delete policy: matches Part 10's "prefer not granting client DELETE
-- unless required" — a session is finished via status='abandoned'/
-- 'completed' (an UPDATE), never removed. Same no-delete-for-members
-- posture as member_events/member_state/weekly_checkins.

-- ------------------------------------------------------------
-- Identity-immutability guard. RLS's UPDATE policy above only restricts
-- WHICH ROWS a member can update (their own) — by itself it does not, and
-- in Postgres CANNOT, restrict which COLUMNS change on an otherwise-
-- permitted update (a WITH CHECK clause only ever sees the NEW row, never
-- both OLD and NEW at once, so it can't express "this column must equal
-- what it was before"). That comparison requires a trigger. Without one, a
-- dual-context member could issue a raw UPDATE reassigning member_id from
-- their Individual profile to their own Gym profile (both would satisfy
-- the RLS ownership check, since both belong to the same auth.uid()) —
-- which would NOT leak to another person, but would silently blur the
-- Individual/Gym isolation Part 12 explicitly requires be provable. This
-- trigger is what makes that provable rather than merely likely: it
-- guarantees member_id/gym_id/audience/plan_id/plan_version_id/
-- source_day_label/source_split/started_at can never change after
-- creation, by any authenticated client, full stop. Mirrors the exact
-- idiom this codebase already trusts for column-level immutability
-- (guard_profile_privileged_columns() on public.profiles) rather than
-- inventing a new mechanism.
-- ------------------------------------------------------------
create or replace function public.guard_workout_session_identity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_role text := coalesce(current_setting('request.jwt.claims', true)::json->>'role', '');
begin
  if caller_role = 'service_role' then
    return new;
  end if;
  if public.get_my_role() = 'super_admin' then
    return new;
  end if;

  if new.member_id         is distinct from old.member_id
     or new.gym_id          is distinct from old.gym_id
     or new.audience        is distinct from old.audience
     or new.plan_id         is distinct from old.plan_id
     or new.plan_version_id is distinct from old.plan_version_id
     or new.source_day_label is distinct from old.source_day_label
     or new.source_split    is distinct from old.source_split
     or new.started_at      is distinct from old.started_at
  then
    raise exception 'Not allowed to modify workout session identity fields';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_workout_sessions_identity_guard on public.workout_sessions;
create trigger trg_workout_sessions_identity_guard
  before update on public.workout_sessions
  for each row execute function public.guard_workout_session_identity();

-- Generic, reusable "touch updated_at" trigger function this codebase
-- already defines once (phase5-events-state.sql) — reused here, not
-- redefined.
drop trigger if exists trg_workout_sessions_updated_at on public.workout_sessions;
create trigger trg_workout_sessions_updated_at
  before update on public.workout_sessions
  for each row execute function public.set_updated_at();


-- ============================================================
-- PART 2 — workout_session_exercises
-- ============================================================
-- One immutable prescription snapshot per exercise in a session, plus a
-- mutable completion-tracking status. exercise_id is DELIBERATELY not a
-- foreign key — the Individual exercise catalog (lib/individual/
-- exerciseLibrary.ts) is code-backed, not a database table, and Gym/legacy
-- plans have no exercise_id at all (see Phase 2A's audit). It stays a
-- plain nullable text column so both cases are representable without
-- fabricating an identity that doesn't exist.
create table if not exists public.workout_session_exercises (
  id                 uuid primary key default gen_random_uuid(),
  session_id         uuid not null references public.workout_sessions(id) on delete cascade,

  -- Order within the session — prescribed exercise order matters and is
  -- part of what's being preserved.
  position           smallint not null check (position > 0),

  -- Catalog identity at the moment this session started (Individual only;
  -- null for Gym/legacy — see Part 16). No FK, by design (see above).
  exercise_id        text,
  exercise_name      text not null,

  -- Resolved once, at snapshot time, and never re-derived — the catalog is
  -- the source of truth for Individual (Part 14); Gym/legacy has no
  -- authoritative source and will be confirmed by the user in Phase 2C,
  -- never guessed silently.
  tracking_modality  text not null check (tracking_modality in ('load_reps', 'reps_only', 'duration', 'load_duration')),

  -- The full raw prescription object as the person actually saw it:
  -- sets/reps/rest/effort/progression/intent/equipment/movement_pattern
  -- for individual_v1, or sets/reps/rest/cue/muscle_group for Gym/legacy.
  -- jsonb, not relational columns, because this is write-once/read-whole/
  -- display-only and the two source shapes genuinely differ — normalizing
  -- it would mean a sparse union of Individual-only and Gym-only columns
  -- for zero query benefit (nothing ever filters on one of its fields).
  -- Matches this codebase's own existing convention for exactly this kind
  -- of data: member_events.event_data, vyra_plan_edits.target/
  -- previous_value/new_value, vyra_memory.structured_value.
  prescription       jsonb not null,

  status             text not null default 'pending'
                     check (status in ('pending', 'completed', 'skipped')),
  skipped_reason     text,

  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),

  unique (session_id, position)
);

comment on table public.workout_session_exercises is 'Vytal — Phase 2B. Immutable per-exercise prescription snapshot, taken once when a workout session starts. prescription/exercise_id/exercise_name/tracking_modality/position/session_id never change after creation — only status/skipped_reason do (enforced by trg_workout_session_exercises_snapshot_guard, not merely by convention).';
comment on column public.workout_session_exercises.exercise_id is 'Individual catalog slug (lib/individual/exerciseLibrary.ts) at snapshot time, or null for Gym/legacy plans, which have no stable exercise identity. Deliberately not a foreign key — the catalog is code, not a table.';
comment on column public.workout_session_exercises.tracking_modality is 'Resolved once at snapshot time. Individual: authoritative from the exerciseLibrary catalog. Gym/legacy: user-confirmed at first log (Phase 2C) — never silently inferred from the exercise name.';

-- No separate index on (session_id) alone: the UNIQUE(session_id, position)
-- constraint above already creates a btree index with session_id as its
-- leading column, which already fully serves "all exercises in this
-- session" (and, as a bonus, returns them pre-sorted by position). A
-- second single-column index here would be purely redundant.

-- Needed for future cross-session progression/frequency queries (Phase 2A
-- Part 12) — not served by the (session_id, position) index, since
-- exercise_id is a different column. Partial: rows with a null exercise_id
-- (every Gym/legacy exercise) can never be looked up this way, so they're
-- excluded from the index entirely.
create index if not exists idx_workout_session_exercises_exercise_id
  on public.workout_session_exercises (exercise_id)
  where exercise_id is not null;

alter table public.workout_session_exercises enable row level security;

-- ------------------------------------------------------------
-- RLS — ownership derives through the parent session, never a duplicated
-- auth/user id on this table. Same join-through-parent shape already
-- established in this codebase for inbody_reports' gym-owner visibility
-- policy (schema.sql) — not a new technique. No delete policy: skipping an
-- exercise is a status update, not a row removal; exercises are only ever
-- removed as a side effect of their parent session being deleted (which
-- itself has no delete policy for members either).
-- ------------------------------------------------------------
drop policy if exists "Members can view own session exercises" on public.workout_session_exercises;
create policy "Members can view own session exercises"
  on public.workout_session_exercises for select
  using (
    exists (
      select 1 from public.workout_sessions ws
      where ws.id = workout_session_exercises.session_id
        and ws.member_id in (select id from public.profiles where user_id = auth.uid())
    )
  );

drop policy if exists "Members can create own session exercises" on public.workout_session_exercises;
create policy "Members can create own session exercises"
  on public.workout_session_exercises for insert
  with check (
    exists (
      select 1 from public.workout_sessions ws
      where ws.id = workout_session_exercises.session_id
        and ws.member_id in (select id from public.profiles where user_id = auth.uid())
    )
  );

drop policy if exists "Members can update own session exercises" on public.workout_session_exercises;
create policy "Members can update own session exercises"
  on public.workout_session_exercises for update
  using (
    exists (
      select 1 from public.workout_sessions ws
      where ws.id = workout_session_exercises.session_id
        and ws.member_id in (select id from public.profiles where user_id = auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.workout_sessions ws
      where ws.id = workout_session_exercises.session_id
        and ws.member_id in (select id from public.profiles where user_id = auth.uid())
    )
  );

-- ------------------------------------------------------------
-- Prescription-snapshot immutability. This is what ACTUALLY prevents
-- session_id/position/exercise_id/exercise_name/tracking_modality/
-- prescription from being overwritten — not merely "the Phase 2C service
-- layer will only ever construct an UPDATE touching status/
-- skipped_reason." Application discipline alone is not defense in depth:
-- a bug or a direct client write would otherwise succeed silently. A plain
-- restrictive RLS policy cannot express this either (WITH CHECK only sees
-- the proposed NEW row, never OLD, so it cannot enforce "column X must
-- equal what it was") — only a trigger can compare OLD vs NEW, which is
-- why this exists. Mirrors guard_profile_privileged_columns()'s exact
-- idiom.
-- ------------------------------------------------------------
create or replace function public.guard_workout_session_exercise_snapshot()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_role text := coalesce(current_setting('request.jwt.claims', true)::json->>'role', '');
begin
  if caller_role = 'service_role' then
    return new;
  end if;
  if public.get_my_role() = 'super_admin' then
    return new;
  end if;

  if new.session_id        is distinct from old.session_id
     or new.position        is distinct from old.position
     or new.exercise_id     is distinct from old.exercise_id
     or new.exercise_name   is distinct from old.exercise_name
     or new.tracking_modality is distinct from old.tracking_modality
     or new.prescription    is distinct from old.prescription
  then
    raise exception 'Not allowed to modify workout session exercise prescription fields';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_workout_session_exercises_snapshot_guard on public.workout_session_exercises;
create trigger trg_workout_session_exercises_snapshot_guard
  before update on public.workout_session_exercises
  for each row execute function public.guard_workout_session_exercise_snapshot();

drop trigger if exists trg_workout_session_exercises_updated_at on public.workout_session_exercises;
create trigger trg_workout_session_exercises_updated_at
  before update on public.workout_session_exercises
  for each row execute function public.set_updated_at();


-- ============================================================
-- PART 3 — workout_sets
-- ============================================================
-- Lean V1 performed-set model. Deliberately does NOT include rpe/rir/
-- distance/load_direction/is_bodyweight/assisted-load columns yet, per
-- explicit instruction — those are added if/when those capabilities are
-- actually built, not spelled out speculatively now. Also deliberately has
-- NO tracking_modality column of its own: modality lives once, on the
-- parent workout_session_exercises row: a set's meaning is only ever
-- interpreted in light of its parent exercise's modality, which the Phase
-- 2C service layer reads via a join before validating/rendering a set —
-- duplicating it here would be exactly the "speculative field" this phase
-- was told not to add.
create table if not exists public.workout_sets (
  id                       uuid primary key default gen_random_uuid(),
  session_exercise_id      uuid not null references public.workout_session_exercises(id) on delete cascade,

  -- Client-assigned, 1-indexed. This is the idempotency key (Part 7,
  -- Phase 2A Part 15) — a retried/double-tapped log for the same set
  -- number converges on the same row via the unique constraint below
  -- rather than creating a duplicate.
  set_number               smallint not null check (set_number > 0),

  set_type                 text not null default 'working'
                           check (set_type in ('working', 'warmup', 'drop')),

  -- load_reps     -> actual_load + actual_reps populated, actual_duration_seconds null.
  -- reps_only     -> actual_reps populated, actual_load stays null (never a fake "0 kg").
  -- duration      -> actual_duration_seconds populated, actual_load/actual_reps stay null.
  -- load_duration -> actual_load + actual_duration_seconds populated, actual_reps stays
  --                  null (loaded carries — e.g. Farmer Carry — tracked for time, not reps).
  -- Deliberately NOT enforced by a CHECK constraint here (Part 7): doing
  -- so would require reading the parent exercise's tracking_modality,
  -- which a same-row CHECK constraint cannot do (Postgres CHECK
  -- constraints only ever see columns of the same row) — modality-aware
  -- validation is correctly the Phase 2C service layer's job, not a
  -- database constraint's.
  actual_load              numeric(6,2) check (actual_load >= 0),
  actual_reps              integer check (actual_reps >= 0),
  actual_duration_seconds  integer check (actual_duration_seconds >= 0),

  completed                boolean not null default true,
  notes                    text,
  logged_at                timestamptz not null default now(),

  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),

  unique (session_exercise_id, set_number)
);

comment on table public.workout_sets is 'Vytal — Phase 2B. One row per set actually performed. actual_load/actual_reps/actual_duration_seconds are populated according to the parent workout_session_exercises.tracking_modality; which fields apply for which modality is Phase 2C service-layer logic, not a database constraint, since that requires reading the parent row. set_number is the idempotency key for logging/editing a set (unique per exercise).';

-- No separate index on (session_exercise_id) alone: UNIQUE(session_exercise_id,
-- set_number) already creates a btree index with session_exercise_id as
-- its leading column — "all sets for this exercise, in set order" is
-- already fully served. A second single-column index would be redundant.

alter table public.workout_sets enable row level security;

-- ------------------------------------------------------------
-- RLS — ownership derives through TWO parents (exercise -> session ->
-- member), same join-based approach as workout_session_exercises above,
-- one level deeper. DELETE is granted here (unlike the two tables above):
-- "delete/correct a set" is an explicit required V1 capability (Phase 2A
-- Part 4) with no equivalent need at the session or exercise level (a
-- session is finished via abandon/complete, an exercise via skip/
-- complete — neither is ever removed as a row).
-- ------------------------------------------------------------
drop policy if exists "Members can view own sets" on public.workout_sets;
create policy "Members can view own sets"
  on public.workout_sets for select
  using (
    exists (
      select 1 from public.workout_session_exercises wse
      join public.workout_sessions ws on ws.id = wse.session_id
      where wse.id = workout_sets.session_exercise_id
        and ws.member_id in (select id from public.profiles where user_id = auth.uid())
    )
  );

drop policy if exists "Members can log own sets" on public.workout_sets;
create policy "Members can log own sets"
  on public.workout_sets for insert
  with check (
    exists (
      select 1 from public.workout_session_exercises wse
      join public.workout_sessions ws on ws.id = wse.session_id
      where wse.id = workout_sets.session_exercise_id
        and ws.member_id in (select id from public.profiles where user_id = auth.uid())
    )
  );

drop policy if exists "Members can edit own sets" on public.workout_sets;
create policy "Members can edit own sets"
  on public.workout_sets for update
  using (
    exists (
      select 1 from public.workout_session_exercises wse
      join public.workout_sessions ws on ws.id = wse.session_id
      where wse.id = workout_sets.session_exercise_id
        and ws.member_id in (select id from public.profiles where user_id = auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.workout_session_exercises wse
      join public.workout_sessions ws on ws.id = wse.session_id
      where wse.id = workout_sets.session_exercise_id
        and ws.member_id in (select id from public.profiles where user_id = auth.uid())
    )
  );

drop policy if exists "Members can delete own sets" on public.workout_sets;
create policy "Members can delete own sets"
  on public.workout_sets for delete
  using (
    exists (
      select 1 from public.workout_session_exercises wse
      join public.workout_sessions ws on ws.id = wse.session_id
      where wse.id = workout_sets.session_exercise_id
        and ws.member_id in (select id from public.profiles where user_id = auth.uid())
    )
  );

drop trigger if exists trg_workout_sets_updated_at on public.workout_sets;
create trigger trg_workout_sets_updated_at
  before update on public.workout_sets
  for each row execute function public.set_updated_at();

-- ------------------------------------------------------------
-- Read-only sanity checks to run AFTER applying this file (no output
-- expected other than confirming zero rows / expected structure — every
-- existing user has zero workout_sessions, by design, until Phase 2C ships
-- a producer):
--
--   select count(*) from public.workout_sessions;             -- expect 0
--   select count(*) from public.workout_session_exercises;     -- expect 0
--   select count(*) from public.workout_sets;                  -- expect 0
--
--   -- Confirm RLS is actually enabled (not just policies defined):
--   select relname, relrowsecurity from pg_class
--   where relname in ('workout_sessions', 'workout_session_exercises', 'workout_sets');
--   -- expect relrowsecurity = true for all three
-- ------------------------------------------------------------

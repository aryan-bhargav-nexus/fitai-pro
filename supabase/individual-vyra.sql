-- Vytal Individual — Phase 4: VYRA (AI companion) data model.
--
-- Three new tables, all Individual-only, all keyed on member_id with NO
-- gym_id column at all (unlike the Gym-shaped member_memories/
-- ai_adaptation_requests tables audited in Phase 4 Part 3, which are
-- structurally coupled to gym_id/RLS-for-gym-staff and were deliberately
-- NOT reused here). VYRA messages themselves reuse the existing, already
-- audience-agnostic `chat_messages` table (member_id, role, content,
-- created_at, no gym_id) — no new table needed for message history.
--
-- Security model, consistent across all three tables: members may SELECT
-- their own rows (so memory/history is reviewable, per Phase 4 Part 14).
-- INSERT/UPDATE/DELETE happen ONLY via the service role from server-side
-- API routes, which independently re-verify ownership from the
-- authenticated session before writing — never from a client-supplied
-- member_id or plan_id (Phase 4 Part 24). This mirrors the existing
-- member_memories convention (no client write policy at all).

-- ── vyra_memory ──────────────────────────────────────────────────────────
-- Durable preferences and temporary context VYRA has learned, kept
-- distinct via `scope` (Phase 4 Part 14). Durable rows never expire
-- (expires_at null); temporary rows carry a stated expiry. At most one
-- ACTIVE row per (member, memory_type, memory_key) — a new value
-- supersedes the old one rather than creating a duplicate or contradictory
-- record (Phase 4 Part 9), mirroring member_memories' "one current row per
-- key" pattern from the existing Gym memory system.
create table if not exists public.vyra_memory (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles(id) on delete cascade,
  scope text not null check (scope in ('durable', 'temporary')),
  memory_type text not null,   -- e.g. 'equipment_constraint', 'dietary_constraint', 'schedule_preference'
  memory_key text not null,    -- e.g. 'hack_squat_machine', 'monday_non_veg'
  memory_value text not null,  -- human-readable statement of what's remembered
  structured_value jsonb,      -- optional structured payload (e.g. {exercise_id, equipment_tag})
  status text not null default 'active' check (status in ('active', 'superseded', 'retired')),
  source text not null default 'vyra_conversation',
  -- Durable memory is never created silently (Phase 4 Part 9) — this is
  -- always true for a row that exists, since the API route that inserts
  -- rows only does so after the user has explicitly confirmed. Kept as an
  -- explicit column (not just an app-code guarantee) so the data itself is
  -- self-documenting on export/review.
  confirmed_by_user boolean not null default true,
  expires_at timestamptz,     -- null = durable (never expires); set for temporary context
  superseded_by uuid references public.vyra_memory(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists vyra_memory_one_active_per_key
  on public.vyra_memory(member_id, memory_type, memory_key)
  where status = 'active';

create index if not exists vyra_memory_member_idx on public.vyra_memory(member_id, status);

alter table public.vyra_memory enable row level security;

create policy "Member can view own VYRA memory"
  on public.vyra_memory for select
  using (member_id in (select id from public.profiles where user_id = auth.uid()));

-- No insert/update/delete policy for regular users — writes are
-- service-role-only from app/api/vyra/* routes, which independently
-- validate ownership and (for durable memory) explicit confirmation.

-- ── vyra_plan_edits ──────────────────────────────────────────────────────
-- Audit trail for every VYRA-driven plan mutation (Phase 4 Part 13).
-- Deliberately NOT hidden chain-of-thought — only actionable, reviewable
-- fields: who, what plan, when, what changed, from what to what, why
-- (a concise user-facing reason), and whether the user confirmed it.
create table if not exists public.vyra_plan_edits (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles(id) on delete cascade,
  plan_id uuid not null references public.plans(id) on delete cascade,
  plan_version_id uuid references public.plan_versions(id) on delete set null,
  change_type text not null check (change_type in (
    'replace_exercise', 'replace_meal_item', 'replace_meal', 'add_recurring_dietary_constraint'
  )),
  target jsonb not null,          -- e.g. {"day":"Day 1","split":"split_a","exercise_id":"hack_squat"}
  previous_value jsonb not null,  -- the specific exercise/meal object being replaced
  new_value jsonb not null,       -- the specific exercise/meal object it became
  reason text not null,           -- concise, user-facing explanation shown at the time
  source text not null default 'vyra',
  user_confirmed boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists vyra_plan_edits_member_idx on public.vyra_plan_edits(member_id, created_at desc);
create index if not exists vyra_plan_edits_plan_idx on public.vyra_plan_edits(plan_id, created_at desc);

alter table public.vyra_plan_edits enable row level security;

create policy "Member can view own VYRA plan edit history"
  on public.vyra_plan_edits for select
  using (member_id in (select id from public.profiles where user_id = auth.uid()));

-- ── individual_checkins ──────────────────────────────────────────────────
-- Vytal Individual's own lightweight adaptive check-in log (Phase 4 Part
-- 15-17). Deliberately NOT a reuse of the Gym product's `weekly_checkins`
-- table — that table's eligibility is hardcoded to a fixed 7-day cadence
-- and its completion flow is wired into the Gym-only signal/memory
-- registry (Phase 4 Part 3 audit). One row per single-question response
-- (not one row per multi-question session) — simpler, and a natural fit
-- for "one lightweight question at a time" (Part 15).
create table if not exists public.individual_checkins (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles(id) on delete cascade,
  domain text not null check (domain in (
    'recovery', 'sleep', 'training_adherence', 'nutrition_adherence',
    'session_difficulty', 'fatigue', 'schedule', 'enjoyment', 'equipment'
  )),
  question_id text not null,
  response text not null,                 -- the raw response (e.g. "4", or a short free-text answer)
  normalized_score smallint check (normalized_score is null or (normalized_score between 0 and 100)),
  created_at timestamptz not null default now()
);

create index if not exists individual_checkins_member_idx on public.individual_checkins(member_id, domain, created_at desc);

alter table public.individual_checkins enable row level security;

create policy "Member can view own check-ins"
  on public.individual_checkins for select
  using (member_id in (select id from public.profiles where user_id = auth.uid()));

comment on table public.vyra_memory is 'Vytal Individual — VYRA durable preferences and temporary context. Phase 4.';
comment on table public.vyra_plan_edits is 'Vytal Individual — audit trail for every VYRA-driven plan mutation. Phase 4.';
comment on table public.individual_checkins is 'Vytal Individual — adaptive check-in responses, one row per question. Phase 4.';

-- Vytal Phase 1: Member Event System + Member State Engine
-- Run in Supabase SQL Editor AFTER all prior phase*/security-hardening/scan-caps files.
-- Idempotent: safe to re-run. Purely additive — no columns or tables are dropped,
-- no existing rows are deleted, no existing behaviour changes until the app code
-- that reads/writes these new columns ships alongside this migration.

-- ============================================================
-- 1. HARDEN member_events (extends the existing table from
--    plan-versioning.sql — does not replace it, existing rows untouched)
-- ============================================================

alter table public.member_events
  add column if not exists event_version   integer not null default 1,
  add column if not exists source          text,
  add column if not exists actor_type      text,
  add column if not exists actor_id        uuid references public.profiles(id) on delete set null,
  add column if not exists occurred_at     timestamptz not null default now(),
  add column if not exists recorded_at     timestamptz not null default now(),
  add column if not exists idempotency_key text;

-- actor_type has a small, stable value set — safe to constrain at the DB level.
-- event_type and source are deliberately NOT constrained here: new event types
-- must not require a migration (enforced instead by the app-layer zod registry
-- in lib/events/registry.ts).
alter table public.member_events drop constraint if exists member_events_actor_type_check;
alter table public.member_events add constraint member_events_actor_type_check
  check (actor_type is null or actor_type in ('member', 'trainer', 'owner', 'system', 'ai'));

-- Backfill existing rows (badge.earned / attendance.check_in / plan.edited /
-- inactivity.notified written before this migration) with a sane default so the
-- new NOT-NULL-by-default occurred_at/recorded_at stay consistent with created_at.
update public.member_events
set occurred_at = created_at, recorded_at = created_at
where occurred_at is distinct from created_at and recorded_at = occurred_at::timestamptz;
-- (Best-effort only — the WHERE guard above prevents this from re-running
-- destructively; if it doesn't match on a re-run that's fine, it's a one-time
-- cosmetic backfill for pre-Phase-1 rows and nothing reads occurred_at for them.)

-- Idempotent event creation: a NULL idempotency_key is never deduplicated
-- (Postgres unique indexes ignore NULLs), only rows that explicitly set one are.
create unique index if not exists member_events_idempotency_key_uidx
  on public.member_events (idempotency_key) where idempotency_key is not null;

-- Every Phase 1 emission site filters/queries by (member_id, event_type,
-- occurred_at) or (gym_id, event_type) — index the common shapes.
create index if not exists idx_member_events_type_occurred
  on public.member_events (member_id, event_type, occurred_at desc);

-- ============================================================
-- 2. profiles.updated_at (reliable update tracking)
-- ============================================================

alter table public.profiles add column if not exists updated_at timestamptz not null default now();

-- Generic, reusable "touch updated_at" trigger function. Checked for an existing
-- equivalent first — none exists in the repo (guard_profile_privileged_columns /
-- guard_gym_privileged_columns are authorization guards, not timestamp helpers).
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- ============================================================
-- 3. DETERMINISTIC CURRENT PLAN
--    plans currently has NO unique constraint on member_id, and the app's
--    .upsert({member_id: ...}) call (no onConflict target, no id in the
--    payload) resolves conflicts on the primary key (id) by default — which
--    a fresh row can never match. In practice this means every plan
--    generation has been INSERTing a new row, not updating one, and "current"
--    has only ever been an implicit ordering assumption (generated_at desc).
--    is_current makes that explicit and DB-enforced.
-- ============================================================

alter table public.plans add column if not exists is_current boolean not null default false;

-- Backfill: mark the most recent generation per member as current. Safe to
-- re-run — it always converges on the same single newest row per member.
with ranked as (
  select id, member_id,
         row_number() over (partition by member_id order by generated_at desc, id desc) as rn
  from public.plans
)
update public.plans p
set is_current = true
from ranked r
where p.id = r.id and r.rn = 1 and p.is_current is distinct from true;

-- Exactly one current plan per member, enforced by Postgres (not just app code).
create unique index if not exists plans_one_current_per_member
  on public.plans (member_id) where is_current = true;

-- Atomically flips the old current plan off and inserts the new one as a
-- single Postgres function call (one implicit transaction) — the simplest
-- consistency guarantee available without a cross-request transaction, and
-- what Part 7 asked to be evaluated. security definer + fixed search_path
-- (matches the existing guard-trigger convention in security-hardening.sql).
create or replace function public.create_current_plan(
  p_member_id uuid,
  p_trainer_assessment text,
  p_workout_plan text,
  p_nutrition_plan text
) returns public.plans
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan public.plans;
begin
  update public.plans
  set is_current = false
  where member_id = p_member_id and is_current = true;

  insert into public.plans (member_id, trainer_assessment, workout_plan, nutrition_plan, is_current, generated_at)
  values (p_member_id, p_trainer_assessment, p_workout_plan, p_nutrition_plan, true, now())
  returning * into v_plan;

  return v_plan;
end;
$$;

-- SECURITY: Postgres grants EXECUTE on new functions to PUBLIC by default,
-- and Supabase's PostgREST layer exposes any function the anon/authenticated
-- roles can execute as a callable RPC endpoint (`supabase.rpc(...)`) directly
-- from the browser. Without this revoke, any signed-in session could call
-- create_current_plan() for an arbitrary p_member_id — completely bypassing
-- the age gate, scan-cap, and rate-limit checks in
-- app/api/generate-plans/route.ts, which is the ONLY intended caller (via the
-- service role). This mirrors why guard_profile_privileged_columns() /
-- guard_gym_privileged_columns() exist: SECURITY DEFINER alone is not an
-- authorization check.
revoke execute on function public.create_current_plan(uuid, text, text, text) from public, anon, authenticated;

-- ============================================================
-- 4. member_state — lightweight, rebuildable, derived current-state cache.
--    NOT a source of truth (see docs/architecture/events-and-state.md).
-- ============================================================

create table if not exists public.member_state (
  member_id             uuid primary key references public.profiles(id) on delete cascade,
  gym_id                uuid references public.gyms(id) on delete set null,

  onboarding_stage      text not null default 'created'
                        check (onboarding_stage in ('created','profile_completed','bca_uploaded','bca_processed','plan_generated','active')),
  lifecycle_status      text not null default 'onboarding'
                        check (lifecycle_status in ('onboarding','active','inactive','archived')),

  current_plan_id       uuid references public.plans(id) on delete set null,
  latest_inbody_id      uuid references public.inbody_reports(id) on delete set null,

  last_active_at        timestamptz,
  last_plan_generated_at timestamptz,

  state_version         integer not null default 1,
  last_event_id         uuid references public.member_events(id) on delete set null,
  last_event_at         timestamptz,

  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create index if not exists idx_member_state_gym on public.member_state(gym_id, lifecycle_status);

drop trigger if exists trg_member_state_updated_at on public.member_state;
create trigger trg_member_state_updated_at
  before update on public.member_state
  for each row execute function public.set_updated_at();

alter table public.member_state enable row level security;

-- Mirrors the existing member_events RLS shape exactly (schema.sql / plan-versioning.sql).
drop policy if exists "Members can view own state" on public.member_state;
create policy "Members can view own state"
  on public.member_state for select
  using (member_id = get_my_profile_id());

drop policy if exists "Gym staff can view their gym member state" on public.member_state;
create policy "Gym staff can view their gym member state"
  on public.member_state for select
  using (get_my_role() in ('gym_owner', 'trainer') and gym_id = get_my_gym_id());

drop policy if exists "Super admin full access on member_state" on public.member_state;
create policy "Super admin full access on member_state"
  on public.member_state for all
  using (get_my_role() = 'super_admin');

-- No insert/update policy for members or staff, intentionally: member_state is
-- only ever written by the service-role via lib/services/memberState.ts.

-- ------------------------------------------------------------
-- 4a. One-time backfill for existing MEMBER-role profiles.
--     Mirrors the deterministic rules implemented in
--     lib/services/memberState.ts::rebuildMemberState() — see that file's
--     header comment if these two ever need to be changed together.
--     Only profiles with role = 'member' get a state row (gym owners/trainers/
--     super_admins don't have an onboarding/plan/BCA journey in this product).
-- ------------------------------------------------------------
insert into public.member_state (
  member_id, gym_id, onboarding_stage, lifecycle_status,
  current_plan_id, latest_inbody_id, last_active_at, last_plan_generated_at,
  last_event_id, last_event_at, state_version
)
select
  p.id,
  p.gym_id,
  case
    when cp.id is not null then 'plan_generated'
    when ib.id is not null then 'bca_processed'
    when p.primary_goal is not null and p.training_experience is not null and p.days_available is not null
      then 'profile_completed'
    else 'created'
  end,
  case when p.onboarding_complete then 'active' else 'onboarding' end,
  cp.id,
  ib.id,
  al.last_check_in,
  cp.generated_at,
  ev.id,
  ev.occurred_at,
  1
from public.profiles p
left join lateral (
  select id, generated_at from public.plans pl
  where pl.member_id = p.id and pl.is_current = true
  limit 1
) cp on true
left join lateral (
  select id from public.inbody_reports ir
  where ir.member_id = p.id
  order by ir.created_at desc
  limit 1
) ib on true
left join lateral (
  select max(check_in_at) as last_check_in from public.attendance_logs a
  where a.member_id = p.id and a.status = 'approved'
) al on true
left join lateral (
  select id, occurred_at from public.member_events me
  where me.member_id = p.id
  order by me.occurred_at desc, me.recorded_at desc
  limit 1
) ev on true
where p.role = 'member'
on conflict (member_id) do nothing;

-- Vytal — Trainer Assignment: database + permission-layer foundation.
-- Run in Supabase SQL Editor AFTER supabase/schema.sql, supabase/plan-versioning.sql,
-- and every phaseN-*.sql file. Idempotent: safe to re-run.
--
-- New permission model:
--   - gym_owner: full access to every profile/record in their own gym (unchanged).
--   - trainer:   access to (a) members explicitly assigned to them, and
--                (b) "general" members (assigned_trainer_id is null) — but NOT
--                members assigned to a different trainer in the same gym.
--   - super_admin: unchanged, full access everywhere.
--
-- This migration is purely additive: assigned_trainer_id defaults to NULL on
-- every existing and newly-created member, which is exactly the "general"
-- state — so applying this file changes zero effective access on day one.
-- Access only narrows once a gym owner explicitly assigns a member to a
-- trainer (via the new POST /api/assign-trainer route, added alongside this
-- migration — no UI ships in this milestone).

-- ============================================================
-- 1. ASSIGNED_TRAINER_ID — the assignment column itself
-- ============================================================

alter table public.profiles
  add column if not exists assigned_trainer_id uuid references public.profiles(id) on delete set null;

comment on column public.profiles.assigned_trainer_id is
  'Only meaningful when role = member. NULL = "general" (visible to every trainer in the gym). Non-null = visible only to that trainer (plus gym_owner/super_admin, who always see everything in-gym). Set only via the service role (see app/api/assign-trainer/route.ts) — guarded by guard_profile_privileged_columns() and validated by validate_member_trainer_assignment().';

-- Direct lookups ("who is this member's trainer") and reverse lookups
-- ("all of trainer X's assigned members") both hit this index.
create index if not exists idx_profiles_assigned_trainer
  on public.profiles(assigned_trainer_id);

-- Serves the roster shape every retrofitted query below now runs:
-- .eq('gym_id', ...).eq('role', 'member') [.or('assigned_trainer_id...')].
create index if not exists idx_profiles_gym_role_trainer
  on public.profiles(gym_id, role, assigned_trainer_id);

-- ============================================================
-- 2. REFERENTIAL INTEGRITY — assigned_trainer_id must point at a real
--    trainer, in the same gym as the member. A plain FK (already added
--    above) can't express "same gym" or "role = trainer" — that needs a
--    trigger, same idiom as guard_profile_privileged_columns().
-- ============================================================

create or replace function public.validate_member_trainer_assignment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_trainer public.profiles;
begin
  if new.assigned_trainer_id is null then
    return new;
  end if;

  if new.assigned_trainer_id = new.id then
    raise exception 'A profile cannot be assigned to itself as a trainer';
  end if;

  if new.role <> 'member' then
    raise exception 'Only member profiles may have an assigned_trainer_id';
  end if;

  select * into v_trainer from public.profiles where id = new.assigned_trainer_id;

  if v_trainer.id is null then
    raise exception 'assigned_trainer_id does not reference an existing profile';
  end if;
  if v_trainer.role <> 'trainer' then
    raise exception 'assigned_trainer_id must reference a profile with role = trainer';
  end if;
  if v_trainer.gym_id is distinct from new.gym_id then
    raise exception 'assigned_trainer_id must belong to the same gym as the member';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_validate_member_trainer_assignment on public.profiles;
create trigger trg_validate_member_trainer_assignment
  before insert or update of assigned_trainer_id, gym_id, role on public.profiles
  for each row execute function public.validate_member_trainer_assignment();

-- ============================================================
-- 3. PROTECT THE COLUMN — members (and trainers) must never be able to
--    self-assign/unassign via their own "update own profile" policy.
--    Re-declares guard_profile_privileged_columns() in full (matching the
--    convention already used by plan-versioning.sql/phase1.sql for
--    handle_new_user()) with assigned_trainer_id added to the protected set.
-- ============================================================

create or replace function public.guard_profile_privileged_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_role text := coalesce(current_setting('request.jwt.claims', true)::json->>'role', '');
begin
  -- Backend (service_role key) bypasses RLS entirely and is trusted.
  if caller_role = 'service_role' then
    return new;
  end if;

  -- A genuine super_admin may manage anything.
  if public.get_my_role() = 'super_admin' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    -- A self-serve caller may only ever create a plain member row for themselves.
    new.role := 'member';
    new.plan_tier := coalesce(new.plan_tier, 'free');
    new.member_cap := null;
    new.subscription_status := 'inactive';
    new.razorpay_customer_id := null;
    new.razorpay_subscription_id := null;
    new.current_period_end := null;
    new.assigned_trainer_id := null;
    return new;
  end if;

  -- UPDATE: forbid any change to protected columns.
  if new.role                     is distinct from old.role
     or new.plan_tier             is distinct from old.plan_tier
     or new.member_cap            is distinct from old.member_cap
     or new.subscription_status   is distinct from old.subscription_status
     or new.razorpay_customer_id  is distinct from old.razorpay_customer_id
     or new.razorpay_subscription_id is distinct from old.razorpay_subscription_id
     or new.current_period_end    is distinct from old.current_period_end
     or new.gym_id                is distinct from old.gym_id
     or new.audience              is distinct from old.audience
     or new.user_id               is distinct from old.user_id
     or new.email                 is distinct from old.email
     or new.assigned_trainer_id   is distinct from old.assigned_trainer_id
  then
    raise exception 'Not allowed to modify protected profile fields';
  end if;

  return new;
end;
$$;
-- (Trigger trg_guard_profile_columns already exists from security-hardening.sql
-- and references this function by name — no need to re-create it.)

-- ============================================================
-- 4. CENTRALIZED ACCESS FUNCTION — the single source of truth for
--    "can the calling staff member see this profile", called from every
--    RLS policy below instead of each table re-deriving its own copy of
--    the gym_owner/trainer visibility rule.
--
--    Non-member target rows (other trainers, the gym owner) are treated
--    exactly as before this migration — visible to any gym staff member in
--    the same gym — since assignment only ever governs MEMBER visibility.
-- ============================================================

create or replace function public.staff_can_access_profile(p_profile_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select case
    when public.get_my_role() = 'super_admin' then true
    when public.get_my_role() not in ('gym_owner', 'trainer') then false
    else exists (
      select 1
      from public.profiles target
      where target.id = p_profile_id
        and target.gym_id = public.get_my_gym_id()
        and (
          public.get_my_role() = 'gym_owner'
          or target.role <> 'member'
          or target.assigned_trainer_id is null
          or target.assigned_trainer_id = public.get_my_profile_id()
        )
    )
  end;
$$;

comment on function public.staff_can_access_profile(uuid) is
  'Trainer Assignment permission model, shared by every RLS policy that scopes gym-staff visibility to a specific member. gym_owner/super_admin: full gym access. trainer: assigned members + general (assigned_trainer_id is null) members only. Mirrors lib/services/permissions.ts''s canAccessMemberRow() — keep both in sync if this logic ever changes.';

-- ============================================================
-- 5. RETROFIT EXISTING RLS POLICIES onto staff_can_access_profile().
--    Every one of these previously read "get_my_role() in ('gym_owner',
--    'trainer') and gym_id = get_my_gym_id()" (or the same idea via an
--    exists-subquery join to profiles) — i.e. any trainer in the gym could
--    see any member's row, unconditionally. Gym-wide, non-member-specific
--    tables (badges catalog, gym_challenges definitions) are intentionally
--    left untouched — assignment only scopes MEMBER data.
-- ============================================================

-- profiles (schema.sql / plan-versioning.sql)
drop policy if exists "Gym owners can view their gym members" on public.profiles;
drop policy if exists "Gym staff can view their gym members" on public.profiles;
create policy "Gym staff can view their gym members"
  on public.profiles for select
  using (public.staff_can_access_profile(id));

-- plans (schema.sql / plan-versioning.sql)
drop policy if exists "Gym owners can view their members plans" on public.plans;
drop policy if exists "Gym staff can view their members plans" on public.plans;
create policy "Gym staff can view their members plans"
  on public.plans for select
  using (public.staff_can_access_profile(member_id));

-- inbody_reports (schema.sql / plan-versioning.sql)
drop policy if exists "Gym owners can view their members inbody" on public.inbody_reports;
drop policy if exists "Gym staff can view their members inbody" on public.inbody_reports;
create policy "Gym staff can view their members inbody"
  on public.inbody_reports for select
  using (public.staff_can_access_profile(member_id));

-- plan_versions (plan-versioning.sql)
drop policy if exists "Gym staff can view their members plan versions" on public.plan_versions;
create policy "Gym staff can view their members plan versions"
  on public.plan_versions for select
  using (public.staff_can_access_profile(member_id));

-- member_events (plan-versioning.sql)
drop policy if exists "Gym staff can view their gym events" on public.member_events;
create policy "Gym staff can view their gym events"
  on public.member_events for select
  using (public.staff_can_access_profile(member_id));

-- attendance_logs (phase2-attendance.sql select policy + phase2b-checkin-approval.sql update policy)
drop policy if exists "Gym staff can view attendance" on public.attendance_logs;
create policy "Gym staff can view attendance"
  on public.attendance_logs for select
  using (public.staff_can_access_profile(member_id));

drop policy if exists "Gym staff can review attendance" on public.attendance_logs;
create policy "Gym staff can review attendance"
  on public.attendance_logs for update
  using (public.staff_can_access_profile(member_id))
  with check (public.staff_can_access_profile(member_id));

-- vytal_score_cache (phase2-attendance.sql)
drop policy if exists "Gym staff can view member scores" on public.vytal_score_cache;
create policy "Gym staff can view member scores"
  on public.vytal_score_cache for select
  using (public.staff_can_access_profile(member_id));

-- streaks (phase3-gamification.sql)
drop policy if exists "Gym staff view member streaks" on public.streaks;
create policy "Gym staff view member streaks"
  on public.streaks for select
  using (public.staff_can_access_profile(member_id));

-- member_badges (phase3-gamification.sql)
drop policy if exists "Gym staff view member badges" on public.member_badges;
create policy "Gym staff view member badges"
  on public.member_badges for select
  using (public.staff_can_access_profile(member_id));

-- challenge_members (phase3-gamification.sql) — was "for all"; preserved as
-- "for all" (no staff write path exists today, but this keeps the same
-- operation coverage as before rather than silently narrowing it).
drop policy if exists "Gym staff view challenge members" on public.challenge_members;
create policy "Gym staff view challenge members"
  on public.challenge_members for all
  using (public.staff_can_access_profile(member_id));

-- vytal_memory_snapshots (phase4-memory.sql)
drop policy if exists "Gym staff view member memory" on public.vytal_memory_snapshots;
create policy "Gym staff view member memory"
  on public.vytal_memory_snapshots for select
  using (public.staff_can_access_profile(member_id));

-- ai_adaptation_requests (phase4-memory.sql) — was "for all"
drop policy if exists "Gym staff manage adaptation requests" on public.ai_adaptation_requests;
create policy "Gym staff manage adaptation requests"
  on public.ai_adaptation_requests for all
  using (public.staff_can_access_profile(member_id));

-- member_state (phase5-events-state.sql)
drop policy if exists "Gym staff can view their gym member state" on public.member_state;
create policy "Gym staff can view their gym member state"
  on public.member_state for select
  using (public.staff_can_access_profile(member_id));

-- weekly_checkins (phase6-weekly-checkins.sql)
drop policy if exists "Gym staff can view their gym checkins" on public.weekly_checkins;
create policy "Gym staff can view their gym checkins"
  on public.weekly_checkins for select
  using (public.staff_can_access_profile(member_id));

-- weekly_checkin_responses (phase6-weekly-checkins.sql)
drop policy if exists "Gym staff can view their gym checkin responses" on public.weekly_checkin_responses;
create policy "Gym staff can view their gym checkin responses"
  on public.weekly_checkin_responses for select
  using (public.staff_can_access_profile(member_id));

-- member_signals (phase8-member-signals.sql)
drop policy if exists "Gym staff can view their gym signals" on public.member_signals;
create policy "Gym staff can view their gym signals"
  on public.member_signals for select
  using (public.staff_can_access_profile(member_id));

-- member_signal_evidence (phase8-member-signals.sql)
drop policy if exists "Gym staff can view their gym signal evidence" on public.member_signal_evidence;
create policy "Gym staff can view their gym signal evidence"
  on public.member_signal_evidence for select
  using (public.staff_can_access_profile(member_id));

-- trainer_signal_actions (phase9-trainer-intelligence.sql)
drop policy if exists "Gym staff can view their gym signal actions" on public.trainer_signal_actions;
create policy "Gym staff can view their gym signal actions"
  on public.trainer_signal_actions for select
  using (public.staff_can_access_profile(member_id));

-- member_memories (phase10-member-memory.sql)
drop policy if exists "Gym staff can view their gym memories" on public.member_memories;
create policy "Gym staff can view their gym memories"
  on public.member_memories for select
  using (public.staff_can_access_profile(member_id));

-- member_memory_evidence (phase10-member-memory.sql)
drop policy if exists "Gym staff can view their gym memory evidence" on public.member_memory_evidence;
create policy "Gym staff can view their gym memory evidence"
  on public.member_memory_evidence for select
  using (public.staff_can_access_profile(member_id));

-- ============================================================
-- End of migration.
-- ============================================================

-- Vytal Individual — Phase 2: pay-first billing + independent 30-day usage
-- window anchor. NOT auto-applied — run by hand in the Supabase SQL Editor.
-- Additive/nullable-safe; safe to re-run.
--
-- PRODUCTION STATE AS OF THIS WRITE (read-only REST probe against the live
-- project, Phase 2 report Part 18 — zero rows written): 8 audience=
-- 'individual' profiles total. Zero have ever reached subscription_status
-- 'trialing' or 'active' — no real Individual paid subscription exists yet.
-- One row (id 41bf9696-c5ee-406c-b890-06a0f2e9e300) is stuck in
-- 'pending_authorization' with a real razorpay_subscription_id
-- (sub_TGunkvdNeiFjUy, created 2026-07-22) that never converted — this
-- migration does not touch it; it will continue resolving through the
-- UNCHANGED legacy webhook path (no `billing_model` note on that
-- subscription) exactly as it already does.
--
-- ============================================================
-- 1. The new, independent usage-window anchor (Phase 2 Part 1).
-- ============================================================
-- Set exactly once — by the Razorpay webhook path only, at the FIRST
-- verified (webhook-confirmed captured payment) activation of a pay-first
-- subscription — and never moved again afterward, including by every later
-- Day-40/renewal charge. lib/individual/entitlements.ts's cycleStart()
-- reads this in preference to everything else once it's non-null; for
-- every row where it's still null (every account that exists before this
-- migration ships, and every complimentary/free-preview row), BCA/
-- regeneration usage-window resolution is COMPLETELY UNCHANGED from
-- today's behavior (trial_started_at / current_period_start / calendar-
-- month fallback, in that order) — see that file's cycleStart() for the
-- exact, already-existing fallback chain this is additive to.
alter table public.profiles
  add column if not exists individual_usage_period_start timestamptz;

comment on column public.profiles.individual_usage_period_start is 'Vytal Individual — Phase 2: independent 30-day BCA/regeneration usage-window anchor, set ONCE by the Razorpay webhook at first verified pay-first payment (subscription.authenticated with a captured, amount-matched addon charge) and never moved again by any later renewal/webhook event. Deliberately NOT current_period_start (Razorpay billing period) — see lib/individual/entitlements.ts computeUsageWindowStart/cycleStart. Null for every account created before this column existed; those keep resolving their usage window exactly as before (no silent migration). Never client-writable.';

-- ============================================================
-- 2. Re-assert the privileged-column guard so a person can never self-write
--    individual_usage_period_start (e.g. to reset their own usage window
--    early via a direct PATCH to their profiles row). Mirrors the exact
--    idempotent create-or-replace pattern every prior version of this
--    function used.
--
--    NOTE ON DRIFT (found during this phase's schema audit, NOT introduced
--    by it): supabase/fix-signup-guard-column-drift.sql's guard body does
--    NOT include access_source/access_type/complimentary_granted_at/
--    complimentary_expires_at (added later by
--    individual-complimentary-access.sql). A live REST probe confirms those
--    four columns DO exist on the production table and DO currently hold
--    real complimentary-grant data, which means either (a) the drift-fix
--    file was never actually applied to production after the complimentary
--    migration, or (b) it was, and the guard currently does NOT protect
--    those four columns from client tampering (RLS is row-level, not
--    column-level — this trigger is the only column-level protection).
--    This migration cannot determine which from read-only REST access
--    alone (pg_get_functiondef isn't exposed over PostgREST) — treat this
--    as a manual verification item (Phase 2 report Part 26/70), and note
--    that the version below is deliberately the UNION of every column any
--    prior version of this function ever protected, so applying THIS file
--    fixes the drift forward regardless of which prior state production is
--    actually in.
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
  if caller_role = 'service_role' then
    return new;
  end if;
  if public.get_my_role() = 'super_admin' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.role := 'member';
    new.plan_tier := coalesce(new.plan_tier, 'free');
    new.member_cap := null;
    new.subscription_status := 'inactive';
    new.razorpay_customer_id := null;
    new.razorpay_subscription_id := null;
    new.current_period_end := null;
    new.current_period_start := null;
    new.trial_started_at := null;
    new.trial_ends_at := null;
    new.first_charge_due_at := null;
    new.cancelled_at := null;
    new.day_5_reminder_sent_at := null;
    new.day_6_reminder_sent_at := null;
    new.pending_plan_key := null;
    new.last_webhook_event_at := null;
    new.past_due_since := null;
    new.is_primary := not exists (select 1 from public.profiles p where p.user_id = new.user_id);
    -- access_source is the one exception deliberately NOT forced to null on
    -- INSERT: app/api/signup-individual/route.ts (service-role) sets it at
    -- account-creation time to distinguish the pay-first Individual funnel
    -- from the pre-existing free /try preview surface (Phase 2 Part 8/9) —
    -- forcing it null here would be harmless for that specific INSERT
    -- (service_role already bypasses this whole function above) but is
    -- called out explicitly so a future reader doesn't "fix" it into the
    -- unconditional-null pattern every other column below uses.
    new.access_type := null;
    new.complimentary_granted_at := null;
    new.complimentary_expires_at := null;
    new.individual_usage_period_start := null;
    return new;
  end if;

  if new.role                     is distinct from old.role
     or new.plan_tier             is distinct from old.plan_tier
     or new.member_cap            is distinct from old.member_cap
     or new.subscription_status   is distinct from old.subscription_status
     or new.razorpay_customer_id  is distinct from old.razorpay_customer_id
     or new.razorpay_subscription_id is distinct from old.razorpay_subscription_id
     or new.current_period_end    is distinct from old.current_period_end
     or new.current_period_start  is distinct from old.current_period_start
     or new.trial_started_at      is distinct from old.trial_started_at
     or new.trial_ends_at         is distinct from old.trial_ends_at
     or new.first_charge_due_at   is distinct from old.first_charge_due_at
     or new.cancelled_at          is distinct from old.cancelled_at
     or new.day_5_reminder_sent_at is distinct from old.day_5_reminder_sent_at
     or new.day_6_reminder_sent_at is distinct from old.day_6_reminder_sent_at
     or new.pending_plan_key      is distinct from old.pending_plan_key
     or new.last_webhook_event_at is distinct from old.last_webhook_event_at
     or new.past_due_since        is distinct from old.past_due_since
     or new.is_primary            is distinct from old.is_primary
     or new.access_source         is distinct from old.access_source
     or new.access_type           is distinct from old.access_type
     or new.complimentary_granted_at is distinct from old.complimentary_granted_at
     or new.complimentary_expires_at is distinct from old.complimentary_expires_at
     or new.individual_usage_period_start is distinct from old.individual_usage_period_start
     or new.gym_id                is distinct from old.gym_id
     or new.audience              is distinct from old.audience
     or new.user_id               is distinct from old.user_id
     or new.email                 is distinct from old.email
  then
    raise exception 'Not allowed to modify protected profile fields';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_profile_columns on public.profiles;
create trigger trg_guard_profile_columns
  before insert or update on public.profiles
  for each row execute function public.guard_profile_privileged_columns();

-- ------------------------------------------------------------
-- Verify afterwards:
--   select column_name from information_schema.columns
--   where table_schema='public' and table_name='profiles'
--     and column_name = 'individual_usage_period_start';
--
--   select pg_get_functiondef('public.guard_profile_privileged_columns()'::regprocedure);
--   -- confirm it references access_source/access_type/complimentary_* AND
--   -- individual_usage_period_start (this file is now the last writer).
-- ------------------------------------------------------------

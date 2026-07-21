-- Vytal Individual — Phase 6.7: 7-day trial reconciliation. NOT auto-applied
-- — run by hand in the Supabase SQL Editor. Safe to re-run (every statement
-- below is idempotent).
--
-- ============================================================
-- WHAT THIS MIGRATION DOES
-- ============================================================
-- 1. Renames the Day 13/14 reminder columns to Day 5/6, matching the
--    founder's final trial policy (7-day trial, not 15-day). The reminder
--    TIMING FORMULA itself (2 days / 1 day before trial_ends_at) is
--    unchanged — see lib/individual/trialState.ts — only the column names
--    and the wall-clock day numbers they correspond to change, because the
--    trial itself is now half as long.
-- 2. Re-creates guard_profile_privileged_columns() to protect the renamed
--    columns instead of the old ones, using the exact idempotent
--    create-or-replace pattern every prior version of this function used
--    (supabase/individual-trial-billing.sql, supabase/individual-past-due-
--    grace.sql, supabase/multi-product-identity.sql).
--
-- No column is added or removed beyond the rename — `profiles.plan_tier`
-- continues to store the SELECTED post-trial plan (Starter/Pro/Elite)
-- exactly as before; Phase 6.7 Part 4's Starter-only trial entitlement is
-- enforced entirely in application code
-- (lib/individual/trialState.getEffectiveEntitlementTier), not by any new
-- column here — see that file for why no redundant "effective_tier" column
-- was introduced.
--
-- ============================================================
-- EXACT MIGRATION ORDER (apply in this order on a fresh/staging database)
-- ============================================================
--   1. supabase/schema.sql
--   2. supabase/security-hardening.sql
--   3. supabase/individual-trial-billing.sql   (creates day_13_reminder_sent_at / day_14_reminder_sent_at)
--   4. supabase/individual-past-due-grace.sql  (re-creates the profile guard trigger, additive)
--   5. supabase/multi-product-identity.sql     (re-creates the profile guard trigger again, adds is_primary)
--   6. supabase/founder-admin-bootstrap.sql    (depends on multi-product-identity.sql's admin_product_contexts table)
--   7. supabase/trial-7-day-reconciliation.sql (THIS FILE — must run after 3, 4 and 5: it renames
--      columns #3 created and re-creates the same trigger #4/#5 last touched, so it must be
--      the last writer of guard_profile_privileged_columns() to avoid a later migration
--      silently reintroducing the old day_13/day_14 column names into the guard.)
--
-- On the current production/staging database (where 1-6 are already
-- applied, per the repo's git history), this file is the only one that
-- still needs to run.

-- ------------------------------------------------------------
-- 1. Rename the reminder columns. Guarded so this is safe to re-run: if the
--    old column no longer exists (already renamed) or the new one already
--    exists, this is a no-op rather than an error.
-- ------------------------------------------------------------
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'day_13_reminder_sent_at'
  ) and not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'day_5_reminder_sent_at'
  ) then
    alter table public.profiles rename column day_13_reminder_sent_at to day_5_reminder_sent_at;
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'day_14_reminder_sent_at'
  ) and not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'day_6_reminder_sent_at'
  ) then
    alter table public.profiles rename column day_14_reminder_sent_at to day_6_reminder_sent_at;
  end if;
end $$;

-- Belt and suspenders for a database that never had the Phase 6 columns at
-- all (e.g. a fresh environment applying this file without ever having run
-- individual-trial-billing.sql's original column names) — ensures the
-- Day 5/6 columns exist either way.
alter table public.profiles
  add column if not exists day_5_reminder_sent_at timestamptz,
  add column if not exists day_6_reminder_sent_at timestamptz;

comment on column public.profiles.day_5_reminder_sent_at is 'Vytal Individual — Phase 6.7. When the Day 5 trial reminder ("ends in 2 days") was sent, for idempotency. Renamed from day_13_reminder_sent_at when the trial length changed from 15 to 7 days; the underlying formula (2 days before trial_ends_at) is unchanged.';
comment on column public.profiles.day_6_reminder_sent_at is 'Vytal Individual — Phase 6.7. When the Day 6 trial reminder ("ends tomorrow") was sent, for idempotency. Renamed from day_14_reminder_sent_at when the trial length changed from 15 to 7 days; the underlying formula (1 day before trial_ends_at) is unchanged.';

-- ------------------------------------------------------------
-- 2. Re-assert the privileged-column guard against the renamed columns.
--    Identical structure/security attributes to every prior version of this
--    function — this is the authoritative, current version, additive only
--    beyond the rename itself.
-- ------------------------------------------------------------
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
    -- Hotfix (post-Phase-6.6): unconditionally forcing false here made
    -- every brand-new signup's only row non-primary — handle_new_user()'s
    -- insert (the on_auth_user_created trigger on auth.users) has no
    -- PostgREST/JWT context, so it always falls into this branch, never the
    -- service_role/super_admin early-return above. See
    -- supabase/multi-product-identity.sql for the full explanation. Compute
    -- it instead: true only when this user_id has no existing profiles row.
    new.is_primary := not exists (select 1 from public.profiles p where p.user_id = new.user_id);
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
-- Verify afterwards with:
--   select column_name from information_schema.columns
--   where table_schema = 'public' and table_name = 'profiles'
--     and column_name in ('day_5_reminder_sent_at', 'day_6_reminder_sent_at',
--                          'day_13_reminder_sent_at', 'day_14_reminder_sent_at');
--   -- expected: exactly day_5_reminder_sent_at and day_6_reminder_sent_at present,
--   -- day_13_reminder_sent_at / day_14_reminder_sent_at absent.
-- ------------------------------------------------------------

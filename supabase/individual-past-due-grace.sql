-- Vytal Individual — Past-due 3-day grace period (V1 payment-failure policy).
-- NOT auto-applied — run by hand in the Supabase SQL Editor. Safe to re-run.
--
-- Adds a single server-owned timestamp marking when a subscription entered
-- past_due, so entitlement enforcement can grant a fixed 3-day grace window
-- (full access + payment-issue banner) and then PAUSE premium entitlements
-- WITHOUT deleting any data, VYRA memory, BCA history, or progress. Recovery
-- (a successful charge) clears it and restores entitlement. The value is only
-- ever written by the service-role webhook path — never by the client.

alter table public.profiles
  add column if not exists past_due_since timestamptz;

comment on column public.profiles.past_due_since is 'Vytal Individual — when the subscription entered past_due (set only by the Razorpay webhook path). Drives the 3-day grace window in lib/individual/trialState.getEffectiveEntitlementTier; cleared to NULL on payment recovery. Never client-writable.';

-- Re-assert the privileged-column guard so a person cannot self-write
-- past_due_since to fake/extend their own grace window. Mirrors the exact
-- idempotent create-or-replace pattern of supabase/individual-trial-billing.sql
-- — this is the authoritative current version of the function, additive only.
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
    new.day_13_reminder_sent_at := null;
    new.day_14_reminder_sent_at := null;
    new.pending_plan_key := null;
    new.last_webhook_event_at := null;
    new.past_due_since := null;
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
     or new.day_13_reminder_sent_at is distinct from old.day_13_reminder_sent_at
     or new.day_14_reminder_sent_at is distinct from old.day_14_reminder_sent_at
     or new.pending_plan_key      is distinct from old.pending_plan_key
     or new.last_webhook_event_at is distinct from old.last_webhook_event_at
     or new.past_due_since        is distinct from old.past_due_since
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

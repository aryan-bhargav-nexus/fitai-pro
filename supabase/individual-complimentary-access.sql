-- Vytal Individual — Complimentary access grants (e.g. influencer gifts).
-- NOT auto-applied — run by hand in the Supabase SQL Editor. Safe to re-run.
--
-- MUST run AFTER supabase/trial-7-day-reconciliation.sql (this file becomes
-- the new last writer of guard_profile_privileged_columns() — see that
-- file's "EXACT MIGRATION ORDER" note, which this one continues).
--
-- A complimentary grant is a THIRD, independent entitlement path, deliberately
-- separate from both of the existing two:
--   - It never sets subscription_status to 'trialing'/'trial_cancelled' and
--     never touches trial_started_at/trial_ends_at — so it can never consume,
--     extend, or be confused with the normal 7-day trial
--     (lib/individual/trialState.ts's TRIAL_LENGTH_DAYS / hasEverTrialed).
--   - It never creates or references a Razorpay subscription
--     (razorpay_subscription_id stays NULL) — so it can never be touched by
--     the Razorpay webhook, and billing logic never has to know it exists.
-- Instead it is bounded purely by a new complimentary_expires_at timestamp,
-- read live by lib/individual/trialState.hasActiveComplimentaryAccess /
-- getEffectiveEntitlementTier — exactly like the trial and past-due grace
-- windows, NO cron job or scheduled reversion is needed. Once
-- complimentary_expires_at passes, the person silently reverts to the normal
-- non-entitled Individual free-preview experience; nothing (plans, BCA
-- history, VYRA memory, the account itself) is ever deleted or altered.
--
-- ============================================================
-- PART 1 — schema: add the complimentary-access columns (idempotent)
-- ============================================================
alter table public.profiles
  add column if not exists access_source text,
  add column if not exists access_type text,
  add column if not exists complimentary_granted_at timestamptz,
  add column if not exists complimentary_expires_at timestamptz;

comment on column public.profiles.access_source is 'How this Individual context was acquired, e.g. ''signup'' (default/organic) or ''influencer'' (hand-granted gift). Informational only — never read by entitlement logic.';
comment on column public.profiles.access_type is 'How access is currently funded: null/''paid'' for normal trial+billing rows, or ''complimentary'' for a hand-granted gift bounded by complimentary_expires_at.';
comment on column public.profiles.complimentary_granted_at is 'When a complimentary grant was made. Audit trail only — never read by entitlement logic.';
comment on column public.profiles.complimentary_expires_at is 'Vytal Individual — end of a hand-granted complimentary access window (set only by this file''s grant block below, run by hand). Drives lib/individual/trialState.hasActiveComplimentaryAccess; independent of trial_ends_at/subscription_status. Never client-writable.';

-- ============================================================
-- PART 2 — re-assert the privileged-column guard so a person can never
-- self-write these columns (e.g. to fake/extend their own complimentary
-- window via a direct PATCH to their profiles row). Mirrors the exact
-- idempotent create-or-replace pattern every prior version of this function
-- used (supabase/individual-trial-billing.sql, individual-past-due-grace.sql,
-- multi-product-identity.sql, trial-7-day-reconciliation.sql) — additive only,
-- no previously-guarded column is removed.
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
    -- Hotfix (post-Phase-6.6): computed, not forced — see
    -- supabase/multi-product-identity.sql for why unconditionally forcing
    -- false here broke every brand-new signup's is_primary resolution.
    new.is_primary := not exists (select 1 from public.profiles p where p.user_id = new.user_id);
    new.access_source := null;
    new.access_type := null;
    new.complimentary_granted_at := null;
    new.complimentary_expires_at := null;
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
     or new.access_source         is distinct from old.access_source
     or new.access_type           is distinct from old.access_type
     or new.complimentary_granted_at is distinct from old.complimentary_granted_at
     or new.complimentary_expires_at is distinct from old.complimentary_expires_at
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

-- ============================================================
-- PART 3 — grant a complimentary Individual Elite window to one person.
--
-- PRE-REQUISITE: the auth user must already exist. If
-- rahul99.notifications@gmail.com has never signed up, create the auth user
-- first: Supabase Dashboard -> Authentication -> Users -> Add User -> enter
-- the email, check "Auto Confirm User", leave password blank (they can use
-- "Forgot password" on the login page to set one later, or you can send a
-- magic link from the same screen) -> Create user. Then run this block.
--
-- Idempotent and safe to re-run for the same email: re-running simply
-- refreshes the 15-day window from "now" (e.g. to manually extend it) rather
-- than creating a duplicate Individual context or a duplicate grant. Refuses
-- (raises a NOTICE, changes nothing) if the identity already has a REAL
-- Razorpay subscription on file, so this can never silently clobber a paying
-- customer.
--
-- To grant a different influencer later: change target_email (and, if you
-- ever want a different window length, grant_days) below and re-run.
-- ============================================================
alter table public.profiles disable trigger trg_guard_profile_columns;

do $$
declare
  target_email text := 'rahul99.notifications@gmail.com';
  grant_days integer := 15;
  target_user_id uuid;
  existing_profile_id uuid;
  existing_razorpay_sub text;
  has_any_profile boolean;
  expires_at timestamptz;
begin
  select id into target_user_id from auth.users where email = target_email limit 1;

  if target_user_id is null then
    raise notice 'individual-complimentary-access: no auth.users row for % — create the user first (Supabase Dashboard -> Authentication -> Users -> Add User), then re-run this block. Nothing granted, nothing changed.', target_email;
    return;
  end if;

  select exists(select 1 from public.profiles where user_id = target_user_id) into has_any_profile;

  select id, razorpay_subscription_id
    into existing_profile_id, existing_razorpay_sub
  from public.profiles
  where user_id = target_user_id and audience = 'individual'
  limit 1;

  if existing_profile_id is not null and existing_razorpay_sub is not null then
    raise notice 'individual-complimentary-access: % already has a real Razorpay subscription (%) on their Individual context — refusing to overwrite plan_tier automatically. Handle this one by hand.', target_email, existing_razorpay_sub;
    return;
  end if;

  expires_at := now() + (grant_days || ' days')::interval;

  if existing_profile_id is null then
    insert into public.profiles (
      user_id, gym_id, role, name, email, audience, plan_tier,
      subscription_status, onboarding_complete, is_primary,
      access_source, access_type, complimentary_granted_at, complimentary_expires_at
    ) values (
      target_user_id, null, 'member', split_part(target_email, '@', 1), target_email, 'individual', 'individual_elite',
      'inactive', false, not has_any_profile,
      'influencer', 'complimentary', now(), expires_at
    )
    returning id into existing_profile_id;
    raise notice 'individual-complimentary-access: CREATED a new Individual context (profile id %) for % — complimentary Elite access until %', existing_profile_id, target_email, expires_at;
  else
    update public.profiles
    set plan_tier = 'individual_elite',
        access_source = 'influencer',
        access_type = 'complimentary',
        complimentary_granted_at = now(),
        complimentary_expires_at = expires_at
    where id = existing_profile_id;
    raise notice 'individual-complimentary-access: UPDATED the existing Individual context (profile id %) for % — complimentary Elite access until %', existing_profile_id, target_email, expires_at;
  end if;
end $$;

alter table public.profiles enable trigger trg_guard_profile_columns;

-- ------------------------------------------------------------
-- Verify afterwards with:
--   select id, user_id, audience, plan_tier, subscription_status,
--          razorpay_subscription_id, access_source, access_type,
--          complimentary_granted_at, complimentary_expires_at,
--          is_primary, onboarding_complete
--   from public.profiles
--   where user_id = (select id from auth.users where email = 'rahul99.notifications@gmail.com')
--     and audience = 'individual';
--   -- expected: plan_tier='individual_elite', subscription_status='inactive',
--   -- razorpay_subscription_id=null, access_source='influencer',
--   -- access_type='complimentary', complimentary_expires_at ~15 days out.
--
-- To revoke early (rare — normally just let it expire on its own):
--   alter table public.profiles disable trigger trg_guard_profile_columns;
--   update public.profiles set complimentary_expires_at = now()
--   where user_id = (select id from auth.users where email = 'rahul99.notifications@gmail.com')
--     and audience = 'individual';
--   alter table public.profiles enable trigger trg_guard_profile_columns;
-- ------------------------------------------------------------

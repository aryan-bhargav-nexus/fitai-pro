-- Vytal Individual — Phase 6: 15-day trial, AutoPay authorization, and
-- separated BCA/regeneration entitlements. NOT auto-applied — run by hand.
--
-- Reuses the existing `profiles.subscription_status` column/type rather than
-- introducing a second, contradictory state model (see lib/billing/plans.ts'
-- extended SubscriptionStatus). Everything below is additive/nullable-safe.

-- ------------------------------------------------------------
-- 1. Trial + billing-cycle timestamps on profiles (Individual only in
--    practice — Gym/Academy/Trainer never populate these, Phase 6 Part 18).
-- ------------------------------------------------------------
alter table public.profiles
  add column if not exists current_period_start   timestamptz,
  add column if not exists trial_started_at        timestamptz,
  add column if not exists trial_ends_at           timestamptz,
  add column if not exists first_charge_due_at     timestamptz,
  add column if not exists cancelled_at            timestamptz,
  add column if not exists day_13_reminder_sent_at timestamptz,
  add column if not exists day_14_reminder_sent_at timestamptz,
  -- Set at /api/razorpay/create-subscription, before the Razorpay checkout
  -- mandate is confirmed — purely informational (e.g. "awaiting authorization
  -- for Pro" in the Subscription UI) until the webhook confirms authorization
  -- and promotes it into plan_tier. Never read by entitlement enforcement.
  add column if not exists pending_plan_key        text;

comment on column public.profiles.trial_started_at is 'Vytal Individual — when the 15-day trial began (set only by the webhook-confirmed subscription.authenticated event, never by the client). Also the permanent "has this person ever trialed" marker (Phase 6 Part 7) — never cleared once set.';
comment on column public.profiles.trial_ends_at is 'Vytal Individual — the disclosed, fixed trial end date. Access to the trialed tier continues through this date even if the person cancels during the trial (Phase 6 Part 8).';
comment on column public.profiles.first_charge_due_at is 'Vytal Individual — the date the first real charge is scheduled (equal to trial_ends_at for a standard trial), shown to the person before they authorize payment.';
comment on column public.profiles.pending_plan_key is 'Vytal Individual — the plan the person selected at checkout, before Razorpay confirms authorization. Informational only; entitlement is never derived from this column.';

-- ------------------------------------------------------------
-- 2. Separate, independently-metered entitlement events (Phase 6 Part 3).
--    Mirrors scan_events' existing shape/RLS pattern exactly.
-- ------------------------------------------------------------
create table if not exists public.bca_analysis_events (
  id         uuid primary key default gen_random_uuid(),
  member_id  uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists bca_analysis_events_member_idx on public.bca_analysis_events(member_id, created_at);
alter table public.bca_analysis_events enable row level security;
drop policy if exists "Members read own bca analysis events" on public.bca_analysis_events;
create policy "Members read own bca analysis events" on public.bca_analysis_events
  for select using (member_id in (select id from public.profiles where user_id = auth.uid()));

create table if not exists public.plan_regeneration_events (
  id         uuid primary key default gen_random_uuid(),
  member_id  uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists plan_regeneration_events_member_idx on public.plan_regeneration_events(member_id, created_at);
alter table public.plan_regeneration_events enable row level security;
drop policy if exists "Members read own plan regeneration events" on public.plan_regeneration_events;
create policy "Members read own plan regeneration events" on public.plan_regeneration_events
  for select using (member_id in (select id from public.profiles where user_id = auth.uid()));

-- ------------------------------------------------------------
-- 3. Webhook idempotency + ordering (Phase 6 Part 15).
--    `event_hash` = sha256 of the raw webhook body — a duplicate delivery of
--    the identical event produces the identical hash, so a unique index is
--    a correct, self-contained dedup key without depending on any specific
--    Razorpay header. `razorpay_event_created_at` is the event's own
--    `created_at` from the webhook body, used to reject a late, out-of-order
--    event from clobbering newer state.
-- ------------------------------------------------------------
alter table public.billing_events
  add column if not exists event_hash text,
  add column if not exists razorpay_event_created_at timestamptz;

create unique index if not exists billing_events_event_hash_idx
  on public.billing_events(event_hash) where event_hash is not null;

-- Tracks the most recent applied event's timestamp per subscription, so an
-- out-of-order redelivery can be detected without scanning billing_events.
alter table public.profiles
  add column if not exists last_webhook_event_at timestamptz;
alter table public.gyms
  add column if not exists last_webhook_event_at timestamptz;

-- ------------------------------------------------------------
-- 4. Extend the Phase-security-hardening guard triggers to also protect the
--    new trial/billing columns from direct client writes. Without this, a
--    person's own RLS-permitted UPDATE of their profile row could set
--    trial_ends_at far in the future or fake subscription_status —
--    supabase/security-hardening.sql's original trigger predates these
--    columns and does not know about them. Re-created with `create or
--    replace` + `drop trigger if exists` / `create trigger`, matching that
--    file's own idempotent pattern exactly — this is the authoritative,
--    current version of both functions, not a second competing one.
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
    new.day_13_reminder_sent_at := null;
    new.day_14_reminder_sent_at := null;
    new.pending_plan_key := null;
    new.last_webhook_event_at := null;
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

create or replace function public.guard_gym_privileged_columns()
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

  if tg_op = 'UPDATE' then
    if new.plan_tier                is distinct from old.plan_tier
       or new.member_cap            is distinct from old.member_cap
       or new.subscription_status   is distinct from old.subscription_status
       or new.razorpay_customer_id  is distinct from old.razorpay_customer_id
       or new.razorpay_subscription_id is distinct from old.razorpay_subscription_id
       or new.current_period_end    is distinct from old.current_period_end
       or new.last_webhook_event_at is distinct from old.last_webhook_event_at
       or new.owner_id              is distinct from old.owner_id
       or new.status                is distinct from old.status
       or new.type                  is distinct from old.type
    then
      raise exception 'Not allowed to modify protected gym fields';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_gym_columns on public.gyms;
create trigger trg_guard_gym_columns
  before insert or update on public.gyms
  for each row execute function public.guard_gym_privileged_columns();

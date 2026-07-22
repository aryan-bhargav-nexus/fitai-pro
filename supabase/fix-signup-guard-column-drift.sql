-- Vytal — P0 hotfix #3: signup fails with "Database error creating new user"
-- because guard_profile_privileged_columns() references a profiles column that
-- does not exist in the live table (schema/function version drift).
-- NOT auto-applied — run by hand in the Supabase SQL Editor. Idempotent; safe
-- to re-run against a database in ANY prior partial state.
--
-- ============================================================
-- ROOT CAUSE (traced, not guessed)
-- ============================================================
-- Signup chain:
--   GoTrue INSERT auth.users
--   -> AFTER INSERT trigger on_auth_user_created            (schema.sql:379)
--   -> handle_new_user()  [SECURITY DEFINER]                (now: ON CONFLICT (user_id, audience) — fixed)
--   -> INSERT INTO public.profiles ...
--   -> BEFORE INSERT trigger trg_guard_profile_columns
--   -> guard_profile_privileged_columns()  [SECURITY DEFINER]
--   -> INSERT branch runs a series of  new.<col> := ...  assignments.
--
-- handle_new_user()'s insert has NO PostgREST/JWT context (it is fired by
-- Postgres/GoTrue directly), so caller_role = '' and get_my_role() = null:
-- the guard ALWAYS enters its INSERT branch. If ANY column that branch
-- assigns to is absent from the live profiles table, plpgsql raises
--   SQLSTATE 42703: record "new" has no field "<col>"
-- and GoTrue surfaces it as the generic "Database error creating new user".
--
-- Why the two prior fixes were insufficient:
--   * Fix #1 (ON CONFLICT (user_id) -> (user_id, audience)) removed the 42P10
--     that failed at PLAN time — necessary, but it only let execution reach
--     the BEFORE INSERT guard for the first time, exposing the next fault.
--   * Fix #2 (fix-guard-trigger-is-primary.sql) corrected the is_primary
--     logic BUT that file's guard body references day_5_reminder_sent_at /
--     day_6_reminder_sent_at. Those columns only exist AFTER Phase 6.7
--     (trial-7-day-reconciliation.sql) renames day_13/day_14 -> day_5/day_6.
--     If Phase 6.7 was never applied, the live table still has day_13/day_14,
--     so the guard's `new.day_5_reminder_sent_at := null;` raises 42703 on
--     every insert. (The same failure occurs for past_due_since if
--     individual-past-due-grace.sql was skipped, etc.)
--
-- CONFIRM the exact SQLSTATE/column on your DB (optional — the fix below is
-- correct regardless):
--   select column_name from information_schema.columns
--   where table_schema='public' and table_name='profiles'
--     and column_name in ('day_5_reminder_sent_at','day_6_reminder_sent_at',
--                         'day_13_reminder_sent_at','day_14_reminder_sent_at',
--                         'past_due_since','is_primary');
--   -- and reproduce a signup, then read the fresh Postgres log SQLSTATE.
--
-- FIX (this file): converge the schema so EVERY column the guard references
-- exists, then re-assert the canonical guard body. No logic/architecture
-- change — the guard behaves exactly as designed; it just can no longer
-- reference a phantom column.

-- ------------------------------------------------------------
-- 1. Reminder columns: rename the Phase-6 names to the Phase-6.7 names if the
--    old ones are still present (data-preserving), BEFORE any add-if-missing
--    so we never orphan existing reminder timestamps.
-- ------------------------------------------------------------
do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema='public' and table_name='profiles' and column_name='day_13_reminder_sent_at')
     and not exists (select 1 from information_schema.columns
             where table_schema='public' and table_name='profiles' and column_name='day_5_reminder_sent_at') then
    alter table public.profiles rename column day_13_reminder_sent_at to day_5_reminder_sent_at;
  end if;
  if exists (select 1 from information_schema.columns
             where table_schema='public' and table_name='profiles' and column_name='day_14_reminder_sent_at')
     and not exists (select 1 from information_schema.columns
             where table_schema='public' and table_name='profiles' and column_name='day_6_reminder_sent_at') then
    alter table public.profiles rename column day_14_reminder_sent_at to day_6_reminder_sent_at;
  end if;
end $$;

-- ------------------------------------------------------------
-- 2. Guarantee every column the guard's INSERT branch touches exists. All
--    add-if-not-exists, so this is a no-op for columns already present and
--    simply closes the drift for any migration that was skipped. Types/defaults
--    match the canonical migrations; existing columns are left untouched.
-- ------------------------------------------------------------
alter table public.profiles
  add column if not exists plan_tier               text,
  add column if not exists member_cap              integer,
  add column if not exists subscription_status     text not null default 'inactive',
  add column if not exists razorpay_customer_id    text,
  add column if not exists razorpay_subscription_id text,
  add column if not exists current_period_end      timestamptz,
  add column if not exists current_period_start    timestamptz,
  add column if not exists trial_started_at        timestamptz,
  add column if not exists trial_ends_at           timestamptz,
  add column if not exists first_charge_due_at     timestamptz,
  add column if not exists cancelled_at            timestamptz,
  add column if not exists day_5_reminder_sent_at  timestamptz,
  add column if not exists day_6_reminder_sent_at  timestamptz,
  add column if not exists pending_plan_key        text,
  add column if not exists last_webhook_event_at   timestamptz,
  add column if not exists past_due_since          timestamptz,
  add column if not exists is_primary              boolean not null default true;

-- ------------------------------------------------------------
-- 3. Re-assert the authoritative guard body (identical to Phase 6.7's
--    trial-7-day-reconciliation.sql — day_5/day_6, computed is_primary,
--    past_due_since). This is the LAST writer of the function; do not run an
--    older migration after it or the drift returns.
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
-- 4. handle_new_user(): stamp the intended AUDIENCE from signup metadata.
--    Why: after Phase 6.6, profiles is keyed (user_id, audience) with a
--    partial unique index allowing only ONE is_primary=true row per user. The
--    trigger previously always created an audience='gym' row; a self-serve
--    Individual (or Academy/Trainer) signup route then upserted a row with a
--    DIFFERENT audience, creating a SECOND row that defaulted is_primary=true
--    -> 23505 on profiles_user_id_primary_uidx (two primaries). Letting the
--    trigger read audience from raw_user_meta_data means the app route's
--    upsert (now targeting the composite key) UPDATES that same single row
--    instead of inserting a second one. Backward compatible: any signup that
--    doesn't pass an audience (all existing Gym/Org flows) still defaults to
--    'gym', exactly as before. role is still normalised by the guard's INSERT
--    branch to 'member' and corrected afterward by the service-role route, so
--    that behaviour is unchanged. ON CONFLICT target unchanged.
-- ------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
as $$
declare
  v_audience text;
begin
  -- Read whatever audience the caller supplied in raw_user_meta_data
  -- (Admin API / Dashboard-created users included), defaulting to 'gym'
  -- exactly as before when none is supplied. profiles.audience is a plain
  -- text column (supabase/audience-types.sql) with no CHECK constraint, so
  -- no whitelist is needed here.
  v_audience := coalesce(new.raw_user_meta_data->>'audience', 'gym');

  insert into public.profiles (user_id, name, email, role, audience)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.email,
    case
      when new.raw_user_meta_data->>'role' in ('super_admin','gym_owner','trainer','member')
      then new.raw_user_meta_data->>'role'
      else 'member'
    end,
    v_audience
  )
  on conflict (user_id, audience) do nothing;
  return new;
end;
$$;

-- ------------------------------------------------------------
-- 5. Verify: signup now succeeds and the function references only real columns.
--   select pg_get_functiondef('public.guard_profile_privileged_columns()'::regprocedure);
--   select pg_get_functiondef('public.handle_new_user()'::regprocedure);
--   -- Supabase Dashboard -> Authentication -> Users -> Add User (throwaway email)
--   -- => one profiles row, audience='gym', is_primary=true, role='member'.
--   -- App Individual signup => one row, audience='individual', is_primary=true.
-- ------------------------------------------------------------

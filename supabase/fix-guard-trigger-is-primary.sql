-- Vytal — hotfix #2: guard_profile_privileged_columns() forces every
-- brand-new signup's profile row to is_primary = false.
-- NOT auto-applied — run by hand in the Supabase SQL Editor. Safe to re-run.
--
-- PRE-REQUISITE: run this AFTER supabase/fix-handle-new-user-conflict.sql
-- (the ON CONFLICT hotfix). That fix was necessary but not sufficient —
-- this is the next statement in the same trigger chain.
--
-- Bug: new-user creation ("Database error creating new user") still fails
-- after the ON CONFLICT fix. Trace: GoTrue inserts into auth.users -> the
-- on_auth_user_created AFTER INSERT trigger fires -> handle_new_user()
-- inserts into public.profiles -> that insert's own BEFORE INSERT trigger,
-- trg_guard_profile_columns, fires guard_profile_privileged_columns().
--
-- Inside that function's INSERT branch (introduced by
-- supabase/multi-product-identity.sql, Phase 6.6), the very last line is:
--   new.is_primary := false;
-- This branch only runs when caller_role <> 'service_role' AND
-- get_my_role() <> 'super_admin'. multi-product-identity.sql's own comment
-- claims "the very first row for a user_id is always created by the
-- on_auth_user_created trigger... which run[s] as service_role and skip[s]
-- this whole guard" — that assumption is false. handle_new_user()'s insert
-- runs as a raw AFTER INSERT trigger fired directly by Postgres/GoTrue, with
-- NO PostgREST/JWT request context at all: current_setting('request.jwt.
-- claims', true) is unset, so caller_role resolves to '' and get_my_role()
-- (which depends on auth.uid() reading the JWT 'sub' claim) resolves to
-- null. Every brand-new signup's profiles insert therefore ALWAYS falls
-- into this branch, never the service_role/super_admin early-return above
-- it — the opposite of what the comment assumes.
--
-- Why the ON CONFLICT fix alone didn't resolve this: the ON CONFLICT bug
-- (42P10) failed at STATEMENT PLANNING time, before Postgres ever attempts
-- to insert a row or fire a single BEFORE ROW trigger. That means this
-- is_primary bug — introduced in the SAME multi-product-identity.sql
-- migration — has been completely unreachable and unobserved on every
-- signup attempt since Phase 6.6 shipped: the ON CONFLICT error always hit
-- first, masking it. Fixing the ON CONFLICT target let the insert actually
-- reach this trigger for the first time, which is exactly when this
-- previously-latent defect started surfacing.
--
-- Effect of the bug: is_primary is a boolean NOT NULL column; forcing it
-- false is not itself a NOT NULL/CHECK violation, so this does not
-- necessarily throw on every install. But public.profiles has RLS enabled
-- with no INSERT policy for the authenticated/anon roles (by design —
-- multi-product-identity.sql's own Part 7 comment: "self-serve profile
-- creation is removed from the RLS surface entirely... every real creation
-- path already runs as service_role, which bypasses RLS"). Since
-- handle_new_user()'s insert does NOT run as service_role (see above), that
-- assumption is false for this path too, and whether the insert raises a
-- hard `new row violates row-level security policy for table "profiles"`
-- (42501) error or silently succeeds depends entirely on whether these
-- SECURITY DEFINER functions are owned by a role that bypasses RLS by
-- ownership (typically true for functions created via the Supabase SQL
-- Editor, owned by `postgres`) — which this migration cannot verify from
-- SQL alone. Either way, the fix below is correct and necessary: it removes
-- the incorrect always-false assumption regardless of which failure mode is
-- occurring. If "Database error creating new user" persists after running
-- this file, check the fresh Postgres log for its SQLSTATE — a 42501 means
-- the RLS-bypass-by-ownership assumption above does NOT hold in this
-- project, and the remaining fix is to grant BYPASSRLS (or table
-- ownership) to whichever role owns handle_new_user() /
-- guard_profile_privileged_columns(), not a further change to this file.
--
-- Fix: compute is_primary instead of forcing it — true only when this
-- user_id has no existing profiles row yet (the real first-ever row,
-- exactly handle_new_user()'s case), false for any later self-serve
-- second-context row (the case this guard originally intended to cover,
-- which in practice never reaches this branch anyway: every real
-- second-context creation path — app/api/individual/add-context/route.ts
-- etc. — runs as service_role and hits the early-return above instead).
-- Preserves all other behavior of the function unchanged.
--
-- This re-creates the CURRENT live definition of
-- guard_profile_privileged_columns() (supabase/trial-7-day-reconciliation.
-- sql's version — day_5/day_6 reminder columns, no complimentary-access
-- columns). If supabase/individual-complimentary-access.sql has ALSO
-- already been run against this database, re-run THAT file instead of this
-- one (it now carries the identical is_primary fix plus the four
-- complimentary-access columns this version doesn't reference).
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

-- No trigger re-creation needed — trg_guard_profile_columns already points
-- at public.guard_profile_privileged_columns() by name; create-or-replace
-- swaps the body in place for the existing trigger.

-- ------------------------------------------------------------
-- Verify afterwards with:
--   select pg_get_functiondef('public.guard_profile_privileged_columns()'::regprocedure);
--   -- expected: INSERT branch ends with
--   -- "new.is_primary := not exists (select 1 from public.profiles p where p.user_id = new.user_id);"
--
-- Then confirm a real signup succeeds (Supabase Dashboard -> Authentication
-- -> Users -> Add User with a throwaway email), and that it produces exactly
-- one public.profiles row with is_primary = true (their only row), audience
-- = 'gym', role = 'member'.
-- ------------------------------------------------------------

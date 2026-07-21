-- Vytal — Multi-Product Identity (Phase 6.6). NOT auto-applied — run by hand,
-- carefully, and only after reading the Phase 6.6 report in full. This is
-- the single highest-blast-radius migration in the codebase: it relaxes the
-- constraint the ENTIRE Gym platform's RLS and routing assumes (exactly one
-- `profiles` row per `auth.users` identity).
--
-- ============================================================
-- WHY THIS IS SAFE FOR EVERY EXISTING USER
-- ============================================================
-- Every existing profiles row is backfilled `is_primary = true` below. A new
-- PARTIAL unique index (`profiles_user_id_primary_uidx`, at most one
-- is_primary=true row per user_id) replaces the old blanket unique
-- constraint on user_id — so for every user who has exactly one row today
-- (100% of existing accounts), NOTHING changes: that row is their one and
-- only row, it's the primary row, and every function/RLS policy that reads
-- "the" profile for a user_id continues to resolve to the exact same row it
-- already resolved to. The relaxation only ever matters for a NEW second
-- row deliberately created for a person who explicitly adds a second
-- product context (Phase 6.6 Parts 4/5) — which cannot happen without the
-- application code this phase adds.
--
-- get_my_role() / get_my_gym_id() / get_my_profile_id() are updated to
-- order by is_primary desc before limit 1 — for a single-row user this is a
-- no-op (only one row to order); for a dual-context user it deterministically
-- resolves to their PRIMARY (original, legacy) context, so every existing
-- Gym-platform RLS policy and every existing Gym-platform application
-- query that relies on these three functions keeps seeing exactly the
-- identity it saw before this migration, for every user whose primary
-- context is Gym (the overwhelming majority — see Phase 6.6 report Section
-- 2/3 for the residual risk this does NOT cover: raw `.eq('user_id',
-- x).single()` JS-client queries that bypass these functions entirely).

-- ------------------------------------------------------------
-- 1. is_primary — the deterministic tiebreaker.
-- ------------------------------------------------------------
alter table public.profiles
  add column if not exists is_primary boolean not null default true;

comment on column public.profiles.is_primary is 'Vytal — Phase 6.6. true = this row is the legacy/default identity for its user_id, used as the deterministic tiebreaker in get_my_role()/get_my_gym_id()/get_my_profile_id() and by any code that has not yet been made context-aware. Every pre-Phase-6.6 row is true (backfilled). A newly-added SECOND product-context row for an existing identity is false.';

-- Explicit, auditable backfill (redundant with the column default above for
-- existing rows, but stated explicitly per the Phase 6.6 backfill-strategy
-- requirement — this UPDATE is a safe no-op if the default already applied
-- it, and is idempotent to re-run).
update public.profiles set is_primary = true where is_primary is null;

-- ------------------------------------------------------------
-- 2. Replace the blanket UNIQUE(user_id) with a PARTIAL unique index that
--    only constrains PRIMARY rows, plus a UNIQUE(user_id, audience) so a
--    person can never accumulate two rows for the SAME product context.
--    The old constraint's name is looked up dynamically rather than
--    hardcoded, so this migration doesn't silently no-op (or fail) if it
--    was created under a different name than Postgres's default
--    `<table>_<column>_key` convention.
-- ------------------------------------------------------------
do $$
declare
  old_constraint_name text;
begin
  select tc.constraint_name into old_constraint_name
  from information_schema.table_constraints tc
  join information_schema.key_column_usage kcu
    on tc.constraint_name = kcu.constraint_name and tc.table_schema = kcu.table_schema
  where tc.table_schema = 'public'
    and tc.table_name = 'profiles'
    and tc.constraint_type = 'UNIQUE'
    and kcu.column_name = 'user_id'
    -- Only a single-column unique constraint on exactly user_id — never
    -- touches a composite constraint that happens to include it.
    and (select count(*) from information_schema.key_column_usage k2
         where k2.constraint_name = tc.constraint_name and k2.table_schema = tc.table_schema) = 1
  limit 1;

  if old_constraint_name is not null then
    execute format('alter table public.profiles drop constraint %I', old_constraint_name);
  end if;
end $$;

create unique index if not exists profiles_user_id_primary_uidx
  on public.profiles(user_id) where is_primary = true;

alter table public.profiles
  drop constraint if exists profiles_user_id_audience_key;
alter table public.profiles
  add constraint profiles_user_id_audience_key unique (user_id, audience);

-- ------------------------------------------------------------
-- 3. Deterministic resolver functions. Same names, same signatures, same
--    security/stability attributes as the originals (schema.sql:104-126) —
--    `create or replace` in place, so every existing RLS policy and every
--    existing SQL caller keeps working unchanged; only the internal
--    resolution order changes (and only matters once >1 row exists).
-- ------------------------------------------------------------
create or replace function public.get_my_role()
returns text
language sql security definer stable
as $$
  select role from public.profiles
  where user_id = auth.uid()
  order by is_primary desc, created_at asc
  limit 1;
$$;

create or replace function public.get_my_gym_id()
returns uuid
language sql security definer stable
as $$
  select gym_id from public.profiles
  where user_id = auth.uid()
  order by is_primary desc, created_at asc
  limit 1;
$$;

create or replace function public.get_my_profile_id()
returns uuid
language sql security definer stable
as $$
  select id from public.profiles
  where user_id = auth.uid()
  order by is_primary desc, created_at asc
  limit 1;
$$;

-- New — Phase 6.6. Individual-specific (and, in general, any
-- audience-specific) application code should call this instead of the
-- ambiguous get_my_profile_id() when it needs THAT SPECIFIC product
-- context's row, regardless of which row is primary for this person.
create or replace function public.get_my_profile_id_for_audience(target_audience text)
returns uuid
language sql security definer stable
as $$
  select id from public.profiles
  where user_id = auth.uid() and audience = target_audience
  limit 1;
$$;

-- New — Phase 6.6. Returns every product-context row this identity owns,
-- for the Product Switcher / context chooser / Account Settings "Your
-- Vytal Access" panel. security definer + the `using` clause below still
-- restricts it to the caller's own rows.
create or replace function public.get_my_profile_contexts()
returns table (id uuid, audience text, role text, gym_id uuid, is_primary boolean, onboarding_complete boolean, name text)
language sql security definer stable
as $$
  select id, audience, role, gym_id, is_primary, onboarding_complete, name
  from public.profiles
  where user_id = auth.uid()
  order by is_primary desc, created_at asc;
$$;

-- ------------------------------------------------------------
-- 4. Extend the profile-guard trigger (Phase 5/6/6.5's
--    guard_profile_privileged_columns) to also protect is_primary — a
--    person must never be able to promote their own secondary row to
--    primary (or demote their primary row) via the RLS-permitted "update
--    your own profile" policy. Re-created with the same idempotent
--    create-or-replace pattern every prior version of this function used.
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
    new.past_due_since := null;
    -- Hotfix (post-Phase-6.6): the assumption below this comment used to be
    -- "the very first row for a user_id is always created by the
    -- on_auth_user_created trigger... which runs as service_role and skips
    -- this whole guard" — that is FALSE. on_auth_user_created fires as a
    -- plain AFTER INSERT trigger on auth.users, invoked directly by
    -- Postgres/GoTrue with no PostgREST/JWT request context at all, so
    -- caller_role is '' and get_my_role() is null: handle_new_user()'s
    -- insert into profiles ALWAYS falls into this branch, never the
    -- service_role/super_admin early-return above. Forcing is_primary
    -- unconditionally to false therefore made every brand-new signup's
    -- only row non-primary, breaking get_my_role()/get_my_gym_id()/
    -- get_my_profile_id() resolution for them. Compute it instead: true
    -- only when this user_id has no existing profiles row yet (the real
    -- first-ever row — handle_new_user()'s actual case), false for any
    -- later self-serve second-context row (the case this guard originally
    -- intended to cover, which in practice is unreachable here anyway since
    -- every real second-context creation path — /api/individual/add-context
    -- etc. — runs as service_role and never reaches this branch).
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
     or new.day_13_reminder_sent_at is distinct from old.day_13_reminder_sent_at
     or new.day_14_reminder_sent_at is distinct from old.day_14_reminder_sent_at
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
-- 5. Admin product contexts — Phase 6.6 Parts 14-17. Entirely separate
--    from the existing `role = 'super_admin'` mechanism (which is Gym's
--    existing, untouched, preserved global admin flag). This table grants
--    PRODUCT-SPECIFIC admin context (Trainer, Individual) without ever
--    touching the founder's existing Gym super_admin row.
-- ------------------------------------------------------------
create table if not exists public.admin_product_contexts (
  user_id     uuid not null references auth.users(id) on delete cascade,
  product     text not null check (product in ('gym', 'trainer', 'individual')),
  granted_at  timestamptz not null default now(),
  granted_by  uuid references auth.users(id),
  primary key (user_id, product)
);

comment on table public.admin_product_contexts is 'Vytal — Phase 6.6. Product-specific administrative access, independent of profiles.role=''super_admin'' (which remains the Gym product''s own, untouched, global admin flag). Only ever written by service_role (bootstrap migrations or a future admin-granting flow) — never by application code checking a hardcoded email.';

alter table public.admin_product_contexts enable row level security;
drop policy if exists "Super admin reads admin product contexts" on public.admin_product_contexts;
create policy "Super admin reads admin product contexts" on public.admin_product_contexts
  for select using (get_my_role() = 'super_admin' or user_id = auth.uid());
-- No insert/update/delete policy for any non-service role — this table is
-- only ever mutated by service-role migrations/bootstrap scripts.

-- ------------------------------------------------------------
-- 6. Last-used product context — Phase 6.6 Part 9/11. One row per auth
--    identity (not per profile row — this is a login-routing preference
--    belonging to the PERSON, not to any one product context).
-- ------------------------------------------------------------
create table if not exists public.user_context_preferences (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  last_context text not null check (last_context in ('individual', 'gym', 'trainer_admin', 'individual_admin', 'gym_admin')),
  updated_at   timestamptz not null default now()
);

comment on table public.user_context_preferences is 'Vytal — Phase 6.6. Which product context this identity last used, for direct routing on a future login when they have more than one valid context. Never authoritative on its own — every routing decision still re-validates real access server-side before using this as a hint (Phase 6.6 Part 10).';

alter table public.user_context_preferences enable row level security;
drop policy if exists "Users manage own context preference" on public.user_context_preferences;
create policy "Users manage own context preference" on public.user_context_preferences
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ------------------------------------------------------------
-- 7. Security hardening — Phase 6.6 Part 24 finding. `profiles`' original
--    "Users can view and update their own profile" policy (schema.sql) is
--    declared `for all using (user_id = auth.uid())` with no explicit
--    `with check` — in Postgres RLS this makes the SAME expression govern
--    INSERT too. The guard_profile_privileged_columns() trigger's INSERT
--    branch (above) already resets role/plan_tier/billing fields/is_primary
--    on any self-serve insert, but it never reset `gym_id` or `audience` —
--    a gap that predates this migration (present in the original Phase-5-era
--    trigger too) and was low-consequence when a person could only ever
--    have ONE profile row total. Multi-product identity makes a self-serve
--    INSERT a normal, expected client operation rather than a rare edge
--    case, so this gap is closed now: self-serve profile creation is
--    removed from the RLS surface entirely (every real creation path
--    already runs as service_role, which bypasses RLS and this trigger's
--    early-return branch — see app/api/signup-individual/route.ts,
--    app/api/individual/add-context/route.ts, app/api/signup-org/route.ts,
--    app/api/create-member/route.ts, all audited in the Phase 6.6 report).
--
-- Phase 6.7 hotfix — this block previously dropped only the OLD policy name
-- before creating the two new ones, so a second run of this file (the new
-- policies already in place from a prior successful run) failed with
-- `policy "Users view own profile" for table "profiles" already exists` —
-- not idempotent, contrary to this file's own header claim. Fixed by also
-- dropping the two policies THIS block creates before re-creating them, so
-- the file can be re-run any number of times against a database in any of
-- its prior states. The `using` clauses are byte-for-byte unchanged —
-- re-creating them is security-equivalent, never weaker.
-- ------------------------------------------------------------
drop policy if exists "Users can view and update their own profile" on public.profiles;
drop policy if exists "Users view own profile" on public.profiles;
drop policy if exists "Users update own profile" on public.profiles;
create policy "Users view own profile" on public.profiles
  for select using (user_id = auth.uid());
create policy "Users update own profile" on public.profiles
  for update using (user_id = auth.uid());
-- No insert/delete policy for the authenticated role — profile creation and
-- deletion only ever happen via service_role (which bypasses RLS
-- entirely), never directly from a client.

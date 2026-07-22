-- Vytal — READ-ONLY diagnostic for rahul99.notifications@gmail.com
-- (known profile id 873f4b18-0523-4b0d-a0f3-64ee85978c46).
--
-- STRICTLY READ-ONLY: no INSERT, UPDATE, DELETE, ALTER, CREATE, DROP,
-- trigger modification, or set_config/role impersonation anywhere in this
-- file. Every statement below is a SELECT or a read-only information_schema
-- lookup. Safe to run any number of times, safe to run in production.
--
-- v2 — fixes a real bug: v1 hand-listed profiles columns including
-- access_source / access_type / complimentary_granted_at /
-- complimentary_expires_at, and FAILED with `42703: column
-- p.access_source does not exist`. Those four columns are only ever added
-- by supabase/individual-complimentary-access.sql's PART 1 — confirmed by
-- this very error to have NEVER been run against production. This version
-- makes NO assumption about which columns exist on public.profiles beyond
-- `id`, `user_id`, `email`, `created_at` (present since the table was
-- first created in supabase/schema.sql, never dropped by anything) and
-- checks everything else it wants to show via a NULL-safe jsonb key
-- extraction (`to_jsonb(p) ->> 'colname'`) instead of a native column
-- reference — a jsonb key that doesn't exist simply reads as NULL, it can
-- never throw 42703, so this cannot fail the same way again regardless of
-- which optional columns do or don't exist in production right now.

-- ============================================================
-- QUERY A — which table(s) have rows referencing Rahul's profile id, and
-- how many. Dynamic catalog introspection (every FK in the public schema
-- that references profiles(id)) — never hardcodes a dependent-table column
-- list, so this part was never affected by the v1 bug and is unchanged.
-- ============================================================
do $$
declare
  target_email text := 'rahul99.notifications@gmail.com';
  target_profile_id uuid;
  fk record;
  cnt bigint;
  any_found boolean := false;
begin
  select p.id into target_profile_id
  from public.profiles p
  join auth.users u on u.id = p.user_id
  where u.email = target_email
  limit 1;

  if target_profile_id is null then
    raise notice 'diagnose-rahul-dependencies: no profiles row found for %.', target_email;
    return;
  end if;

  raise notice 'diagnose-rahul-dependencies: scanning dependencies for profile id % (%).', target_profile_id, target_email;
  raise notice 'diagnose-rahul-dependencies: table_name | column_name | dependent_row_count';

  for fk in
    select tc.table_name, kcu.column_name, tc.constraint_name
    from information_schema.table_constraints tc
    join information_schema.key_column_usage kcu
      on tc.constraint_name = kcu.constraint_name and tc.table_schema = kcu.table_schema
    join information_schema.constraint_column_usage ccu
      on tc.constraint_name = ccu.constraint_name and tc.table_schema = ccu.table_schema
    where tc.constraint_type = 'FOREIGN KEY'
      and tc.table_schema = 'public'
      and ccu.table_name = 'profiles'
      and ccu.column_name = 'id'
    order by tc.table_name, kcu.column_name
  loop
    execute format('select count(*) from public.%I where %I = $1', fk.table_name, fk.column_name)
      into cnt
      using target_profile_id;
    if cnt > 0 then
      raise notice '  % | % | %', fk.table_name, fk.column_name, cnt;
      any_found := true;
    end if;
  end loop;

  if not any_found then
    raise notice 'diagnose-rahul-dependencies: zero dependent rows found in any table — this profile has no dependent data at all.';
  else
    raise notice 'diagnose-rahul-dependencies: scan complete. Tables not listed above have zero matching rows.';
  end if;
end $$;

-- ============================================================
-- QUERY B — Rahul's auth state. auth.users' schema is Supabase-platform-
-- managed (not altered by any migration in this repo), so these five
-- columns are stable; only non-sensitive fields are selected (no password
-- hash, no confirmation/recovery/reauthentication tokens).
-- ============================================================
select id as auth_user_id, email, created_at as auth_created_at,
       confirmed_at as auth_confirmed_at, last_sign_in_at
from auth.users
where email = 'rahul99.notifications@gmail.com';

-- ============================================================
-- QUERY C — Rahul's profiles row(s), read via to_jsonb() + NULL-safe key
-- extraction rather than native column references, specifically so this
-- cannot fail with 42703 again regardless of which optional columns this
-- production database does or doesn't have yet. A field showing NULL here
-- means either the value is genuinely unset OR the column doesn't exist in
-- production — QUERY D below tells you which, explicitly.
-- ============================================================
select
  p.id::text                                        as profile_id,
  p.user_id::text,
  row_to_json(p) ->> 'audience'                      as audience,
  row_to_json(p) ->> 'role'                           as role,
  row_to_json(p) ->> 'gym_id'                         as gym_id,
  row_to_json(p) ->> 'is_primary'                     as is_primary,
  row_to_json(p) ->> 'onboarding_complete'            as onboarding_complete,
  row_to_json(p) ->> 'subscription_status'            as subscription_status,
  row_to_json(p) ->> 'plan_tier'                      as plan_tier,
  row_to_json(p) ->> 'trial_started_at'                as trial_started_at,
  row_to_json(p) ->> 'trial_ends_at'                   as trial_ends_at,
  (row_to_json(p) ->> 'razorpay_customer_id') is not null      as has_razorpay_customer_id,
  (row_to_json(p) ->> 'razorpay_subscription_id') is not null  as has_razorpay_subscription_id,
  row_to_json(p) ->> 'access_source'                  as access_source,
  row_to_json(p) ->> 'access_type'                    as access_type,
  row_to_json(p) ->> 'complimentary_expires_at'       as complimentary_expires_at,
  row_to_json(p) ->> 'created_at'                     as profile_created_at
from public.profiles p
join auth.users u on u.id = p.user_id
where u.email = 'rahul99.notifications@gmail.com';

-- Any OTHER profiles rows for this identity (there should be exactly one
-- total, the row shown above) — id/user_id/created_at are original
-- schema.sql columns, guaranteed present since table creation; audience/
-- is_primary read via the same NULL-safe extraction as above:
select
  id::text, user_id::text,
  row_to_json(profiles) ->> 'audience'    as audience,
  row_to_json(profiles) ->> 'is_primary'  as is_primary,
  created_at
from public.profiles
where user_id = (select id from auth.users where email = 'rahul99.notifications@gmail.com');

-- ============================================================
-- QUERY D — which columns THIS diagnostic asked about actually exist on
-- production's public.profiles right now. Pure information_schema read.
-- This is what tells you whether a NULL in Query C means "unset" or
-- "column doesn't exist yet."
-- ============================================================
select col as column_checked,
       exists(
         select 1 from information_schema.columns
         where table_schema = 'public' and table_name = 'profiles' and column_name = col
       ) as exists_in_production
from unnest(array[
  'audience','role','gym_id','is_primary','onboarding_complete',
  'subscription_status','plan_tier','trial_started_at','trial_ends_at',
  'razorpay_customer_id','razorpay_subscription_id',
  'access_source','access_type','complimentary_granted_at','complimentary_expires_at'
]) as col
order by exists_in_production, col;

-- ============================================================
-- QUERY E — targeted check of the LEADING HYPOTHESIS for the "2 dependent
-- rows" reported by the identity-fix script's earlier run:
-- policy_acceptances. recordAcceptance() (lib/services/policyAcceptance.ts)
-- always writes exactly one row per policy TYPE (privacy + terms = 2 rows)
-- in a single call — the only table where one ordinary action (reaching
-- /accept-policies and clicking Continue) produces exactly 2 rows for one
-- member_id, with no onboarding/BCA/plan data required. Guarded by an
-- explicit table-existence check first (this table comes from
-- supabase/phase7-privacy-governance.sql — presumed deployed, but checked
-- rather than assumed, per the whole point of this fix). Non-sensitive
-- columns only. THIS IS EVIDENCE, NOT A CONCLUSION — do not treat a 2-row
-- match here as proof without also confirming Query A pointed at this
-- exact table.
-- ============================================================
do $$
begin
  if to_regclass('public.policy_acceptances') is null then
    raise notice 'diagnose-rahul-dependencies: public.policy_acceptances does not exist in production — cannot be the source of the 2 dependent rows.';
  else
    raise notice 'diagnose-rahul-dependencies: public.policy_acceptances exists — see the SELECT result below for its actual rows for Rahul.';
  end if;
end $$;

select id, policy_type, policy_version, source, accepted_at
from public.policy_acceptances
where member_id = (
  select p.id from public.profiles p
  join auth.users u on u.id = p.user_id
  where u.email = 'rahul99.notifications@gmail.com'
)
order by policy_type;

-- ------------------------------------------------------------
-- HOW TO READ THIS:
-- 1. Query A's NOTICEs are the ground truth for "which table(s), how many
--    rows" — read this first.
-- 2. Query D tells you which of the "wanted" profiles columns actually
--    exist in production right now — if access_source/access_type/
--    complimentary_granted_at/complimentary_expires_at show
--    exists_in_production=false, that CONFIRMS supabase/individual-
--    complimentary-access.sql's PART 1 has never been run here (matches
--    the 42703 error that broke v1 of this diagnostic).
-- 3. If Query A shows ONLY "policy_acceptances | member_id | 2", cross-
--    check against Query E's result — it should show exactly 2 rows
--    (policy_type='privacy' and 'terms'). That combination confirms the
--    hypothesis and supabase/fix-rahul-individual-context.sql's
--    policy_acceptances allowlist applies safely.
-- 4. If Query A shows ANY OTHER table, STOP — do not run the identity-fix
--    script yet. Report back which table(s) and row counts.
-- ------------------------------------------------------------

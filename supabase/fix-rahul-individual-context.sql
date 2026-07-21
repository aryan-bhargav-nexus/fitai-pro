-- Vytal — emergency identity-fix: rahul99.notifications@gmail.com was
-- auto-provisioned into the default 'gym' audience instead of 'individual'.
-- NOT auto-applied — run by hand in the Supabase SQL Editor, ALONE (not
-- concatenated with any other file — same "run it alone" convention as
-- supabase/founder-admin-bootstrap.sql, so a statement from an unrelated
-- file can never interfere with this one). Does not disable any trigger —
-- see the authorization note beside the UPDATE below for how it writes the
-- guarded `audience` column safely instead.
--
-- SCOPED TO rahul99.notifications@gmail.com ONLY. Resolves auth.users.id
-- from the email (never a hardcoded UUID). Fails safely (RAISE NOTICE, zero
-- writes) on every unexpected condition: no such user, no profile row,
-- already has an Individual context, existing row doesn't match the exact
-- "accidental default gym row" shape, or ANY dependent data is found
-- anywhere in the schema. Never touches any other user's data — every
-- statement here is scoped by this one resolved user_id/profile id.
--
-- ROOT CAUSE (see the accompanying report for the full trace):
-- handle_new_user() (fixed by supabase/fix-handle-new-user-conflict.sql and
-- supabase/fix-guard-trigger-is-primary.sql) inserts a profiles row with NO
-- explicit `audience` — so it always takes the column default, 'gym'
-- (supabase/audience-types.sql). That's correct for the ordinary web signup
-- flows (which explicitly set audience afterward — see
-- app/api/signup-individual/route.ts, app/api/individual/add-context/
-- route.ts) but wrong for an account provisioned directly via Supabase Auth
-- (Dashboard "Add User"), which never calls that follow-up code.
-- middleware.ts's login routing (lib/product-context.ts:
-- productContextForAudience) treats any non-'individual' audience as the
-- Gym product, and resolveHomeForProfile sends an incomplete, non-owner,
-- non-trainer profile to /onboard (the Gym wizard) — exactly what was
-- observed. This file does NOT change handle_new_user() or the guard
-- trigger — see the report's Part 8 for why, and for the safest procedure
-- for future manual accounts.
--
-- WHAT THIS DOES NOT TOUCH: subscription_status, plan_tier, trial_started_at,
-- trial_ends_at, first_charge_due_at, razorpay_customer_id,
-- razorpay_subscription_id, current_period_start/end, or any complimentary-
-- access column. This file only ever writes `audience` and
-- `onboarding_complete` (both explained below) — it cannot start the normal
-- 7-day trial, cannot touch Razorpay, and cannot change billing state,
-- because it never assigns to any of those columns.

do $$
declare
  target_email text := 'rahul99.notifications@gmail.com';
  target_user_id uuid;
  gym_profile record;
  fk record;
  cnt bigint;
  dependent_total bigint := 0;
begin
  select id into target_user_id from auth.users where email = target_email limit 1;
  if target_user_id is null then
    raise notice 'fix-rahul-individual-context: no auth.users row for % — nothing changed.', target_email;
    return;
  end if;

  -- Rahul must have exactly one profiles row today (his auto-provisioned
  -- default one) and it must not already be Individual.
  select count(*) into cnt from public.profiles where user_id = target_user_id;
  if cnt = 0 then
    raise notice 'fix-rahul-individual-context: % has no profiles row at all — nothing to convert. Nothing changed.', target_email;
    return;
  end if;
  if cnt > 1 then
    raise notice 'fix-rahul-individual-context: % already has % profiles rows — this script only handles the single-accidental-row case. Nothing changed; review manually.', target_email, cnt;
    return;
  end if;

  select * into gym_profile from public.profiles where user_id = target_user_id limit 1;

  if gym_profile.audience = 'individual' then
    raise notice 'fix-rahul-individual-context: % already has audience=individual (profile id %) — nothing changed.', target_email, gym_profile.id;
    return;
  end if;

  -- Refuse to touch anything that doesn't look EXACTLY like the accidental,
  -- unused default row this script is designed to correct — never a real
  -- Gym membership (gym_id is null), never an owner/trainer/admin role.
  if gym_profile.audience <> 'gym' or gym_profile.gym_id is not null or gym_profile.role <> 'member' then
    raise notice 'fix-rahul-individual-context: %''s existing profile (id %) does not match the expected accidental-default-row shape (audience=%, gym_id=%, role=%) — refusing to convert automatically. Needs manual review.',
      target_email, gym_profile.id, gym_profile.audience, gym_profile.gym_id, gym_profile.role;
    return;
  end if;

  -- Dynamically check EVERY foreign key in the public schema that
  -- references profiles(id) for a row pointing at THIS profile — rather
  -- than hand-maintaining a table list that could drift or miss one. Any
  -- dependent row anywhere (attendance, BCA, plans, policy acceptances,
  -- billing events, VYRA memory, etc.) means this is not an empty
  -- accidental profile, and this script stops without changing anything.
  for fk in
    select tc.table_name, kcu.column_name
    from information_schema.table_constraints tc
    join information_schema.key_column_usage kcu
      on tc.constraint_name = kcu.constraint_name and tc.table_schema = kcu.table_schema
    join information_schema.constraint_column_usage ccu
      on tc.constraint_name = ccu.constraint_name and tc.table_schema = ccu.table_schema
    where tc.constraint_type = 'FOREIGN KEY'
      and tc.table_schema = 'public'
      and ccu.table_name = 'profiles'
      and ccu.column_name = 'id'
  loop
    execute format('select count(*) from public.%I where %I = $1', fk.table_name, fk.column_name)
      into cnt
      using gym_profile.id;
    if cnt > 0 then
      raise notice 'fix-rahul-individual-context: found % dependent row(s) in public.%.% referencing profile id %.', cnt, fk.table_name, fk.column_name, gym_profile.id;
      dependent_total := dependent_total + cnt;
    end if;
  end loop;

  if dependent_total > 0 then
    raise notice 'fix-rahul-individual-context: % total dependent row(s) found — this profile is NOT empty. Nothing changed; review manually before proceeding.', dependent_total;
    return;
  end if;

  -- Confirmed: an empty, accidental, unused default-gym row with zero
  -- dependent data anywhere. Safe to convert in place rather than leave a
  -- bogus Gym context behind (he was never legitimately a Gym user) or
  -- create a second orphaned row. is_primary is untouched — this remains
  -- his only profiles row either way, so unique(user_id, audience) and the
  -- one-primary-context partial index are trivially satisfied.
  -- onboarding_complete is explicitly (re)set to false so he goes through
  -- Vytal Individual's own onboarding fresh, regardless of any partial
  -- interaction with the Gym wizard he may have been redirected to before
  -- this fix.
  --
  -- Authorization for this UPDATE: guard_profile_privileged_columns()
  -- (trg_guard_profile_columns) blocks non-service-role writes to
  -- `audience`. Rather than disabling that trigger table-wide (a window,
  -- however small, where ANY concurrent write to ANY row on this table from
  -- ANY session would also bypass the guard, and which depends on the SQL
  -- Editor batching this whole file as one transaction to be safely undone
  -- on error), set_config(..., true) here is a SET LOCAL: Postgres itself
  -- guarantees it reverts at the end of THIS transaction — commit or
  -- rollback, no second statement required, invisible to every other
  -- session throughout. It presents exactly the credential
  -- guard_profile_privileged_columns() already explicitly trusts
  -- (request.jwt.claims->>'role' = 'service_role', the same check every
  -- real service-role application route satisfies), scoped to only this
  -- one UPDATE.
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);

  update public.profiles
  set audience = 'individual',
      onboarding_complete = false
  where id = gym_profile.id;

  raise notice 'fix-rahul-individual-context: converted profile id % for % — audience gym -> individual, gym_id stays null, role stays member, is_primary stays %, onboarding_complete reset to false. subscription_status/plan_tier/trial/razorpay columns were NOT touched.',
    gym_profile.id, target_email, gym_profile.is_primary;
end $$;

-- ------------------------------------------------------------
-- Verify afterwards (Rahul only) with:
--
--   select
--     u.email,
--     p.id            as profile_id,
--     p.user_id,
--     p.audience,
--     p.role,
--     p.gym_id,
--     p.is_primary,
--     p.subscription_status,
--     p.plan_tier,
--     p.onboarding_complete
--   from auth.users u
--   join public.profiles p on p.user_id = u.id
--   where u.email = 'rahul99.notifications@gmail.com';
--
--   -- expected exactly one row:
--   -- audience='individual', role='member', gym_id=null, is_primary=true,
--   -- subscription_status='inactive', plan_tier='free',
--   -- onboarding_complete=false
--
-- Any other product-context rows for this identity (there should be none):
--   select id, audience, is_primary from public.profiles
--   where user_id = (select id from auth.users where email = 'rahul99.notifications@gmail.com');
-- ------------------------------------------------------------

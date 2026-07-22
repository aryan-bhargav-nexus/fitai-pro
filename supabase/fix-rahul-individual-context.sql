-- Vytal — emergency identity-fix (v2, fail-closed): rahul99.notifications@
-- gmail.com was auto-provisioned into the default 'gym' audience instead of
-- 'individual'. NOT auto-applied — run by hand in the Supabase SQL Editor,
-- ALONE (not concatenated with any other file).
--
-- ============================================================
-- WHY v1 (the previous version of this file) did not change anything
-- ============================================================
-- Verified after running it: audience='gym', is_primary=true — unchanged.
-- v1 used `RAISE NOTICE ... ; RETURN;` for every safety check, including
-- the "does this row match the exact expected accidental-gym-row shape"
-- check (audience='gym' AND gym_id IS NULL AND role='member'). That check
-- (or, less likely, the dependent-data scan, or the row-count check) most
-- plausibly returned silently — a NOTICE is easy to miss in the SQL
-- Editor's output panel, and the script's `COMMIT` still succeeds with zero
-- writes, which reads as "ran fine" even though nothing happened. v1 never
-- reported an error, and the operator did not see one, which is exactly
-- consistent with a silent early RETURN rather than a failure of the
-- service-role authorization mechanism.
--
-- The service-role mechanism itself (`set_config('request.jwt.claims',
-- '{"role":"service_role"}', true)`) was re-verified line-by-line against
-- the ACTUAL currently deployed guard function (supabase/fix-guard-trigger-
-- is-primary.sql, and identically in every other file that (re)creates it):
--   caller_role text := coalesce(current_setting('request.jwt.claims', true)::json->>'role', '');
--   if caller_role = 'service_role' then return new; end if;
-- `caller_role` is computed fresh from that GUC every time the trigger
-- fires (it's a DECLARE-section initializer evaluated at call time, not a
-- cached value) — so a `set_config(..., true)` (SET LOCAL semantics) issued
-- earlier in the SAME transaction, before the UPDATE statement that fires
-- this trigger, IS visible to it. This mechanism is sound. But this script
-- does not merely assume that: it reads the GUC back and confirms it before
-- ever attempting the UPDATE (see below) — if that self-check ever fails,
-- the script raises immediately rather than proceeding on faith. Most
-- likely, v1 simply never reached this line at all.
--
-- ============================================================
-- WHAT'S DIFFERENT IN v2
-- ============================================================
-- Every guard condition now RAISE EXCEPTIONs (aborting and rolling back the
-- transaction) instead of RAISE NOTICE + RETURN — a failure is now
-- impossible to miss: the SQL Editor shows a hard red error naming exactly
-- which condition failed and the actual value found. The service-role
-- authorization is read back and verified before use. The UPDATE's WHERE
-- clause re-states every precondition (defense in depth, not just relying
-- on the earlier checks). Row count is verified via GET DIAGNOSTICS.
-- The resulting row is re-read and verified in full before the script
-- reports success — if verification fails, it raises and the whole
-- transaction (including the UPDATE) rolls back.
--
-- Does NOT disable trg_guard_profile_columns table-wide — no window where
-- ANY concurrent write from ANY session could bypass the guard.
--
-- WHAT THIS DOES NOT TOUCH: subscription_status, plan_tier, trial_started_at,
-- trial_ends_at, first_charge_due_at, razorpay_customer_id,
-- razorpay_subscription_id, current_period_start/end, policy_acceptances,
-- or any complimentary-access column. Only `audience` and
-- `onboarding_complete` are ever assigned — it cannot start the normal
-- 7-day trial, cannot touch Razorpay, cannot create billing records, and
-- cannot create a second profiles row (UPDATE only, never INSERT).
--
-- ============================================================
-- WHY THIS VERSION ALLOWLISTS policy_acceptances SPECIFICALLY
-- ============================================================
-- A prior run aborted with: "2 total dependent row(s) found referencing
-- profile id 873f4b18-0523-4b0d-a0f3-64ee85978c46". Run
-- supabase/diagnose-rahul-dependencies.sql (read-only) FIRST to confirm
-- which table(s) — this script only proceeds automatically if the ONLY
-- dependency found is policy_acceptances; anything else still aborts.
--
-- Reasoning: policy_acceptances.member_id references profiles(id), but
-- consent is IDENTITY-level, not audience-level, by this codebase's own
-- existing design — middleware.ts's first-login policy gate checks
-- acceptance against the person's is_primary profile regardless of which
-- product path they're accessing (its own comment: "checked against their
-- primary context's acceptance record"). Changing `audience` on the same
-- profiles.id (same row, same id, same user_id — never deleted, never
-- recreated) does not invalidate what that row's policy_acceptances rows
-- represent: "this human accepted the current Terms/Privacy," which stays
-- equally true whether their audience reads gym or individual. It is
-- also EXACTLY what recordAcceptance() (lib/services/policyAcceptance.ts)
-- always writes as one unit — one row per policy type (privacy + terms),
-- i.e. exactly 2 rows per acceptance event — matching the reported count.
-- Every OTHER table remains under the original blanket-abort rule: any row
-- found anywhere else still aborts the whole script, unmodified.
-- ============================================================

do $$
declare
  target_email text := 'rahul99.notifications@gmail.com';
  target_user_id uuid;
  profile_count int;
  p record;
  fk record;
  dep_cnt bigint;
  allowed_dependent_total bigint := 0;
  unexpected_dependent_total bigint := 0;
  claims_readback text;
  updated_rows int;
  v record;
begin
  -- 1. Auth user must exist.
  select id into target_user_id from auth.users where email = target_email limit 1;
  if target_user_id is null then
    raise exception 'fix-rahul-individual-context: no auth.users row for % — refusing to proceed. Nothing changed.', target_email;
  end if;

  -- 2. Exactly one profiles row must exist for him.
  select count(*) into profile_count from public.profiles where user_id = target_user_id;
  if profile_count <> 1 then
    raise exception 'fix-rahul-individual-context: expected exactly 1 profiles row for % but found % — refusing to proceed. Nothing changed.', target_email, profile_count;
  end if;

  select * into p from public.profiles where user_id = target_user_id limit 1;

  -- 3. The row must match the EXACT expected pre-state — an accidental,
  -- unused default-gym row, never a real Gym/Trainer relationship. Each
  -- condition is checked and reported separately so a failure names exactly
  -- what didn't match.
  if p.audience is distinct from 'gym' then
    raise exception 'fix-rahul-individual-context: expected audience=gym for % but found audience=% (profile id %) — refusing to proceed. If this already reads individual, no fix is needed; investigate before re-running.', target_email, p.audience, p.id;
  end if;

  if p.role is distinct from 'member' then
    raise exception 'fix-rahul-individual-context: expected role=member for % but found role=% (profile id %) — this does not match the expected accidental-default-row shape. Refusing to proceed.', target_email, p.role, p.id;
  end if;

  if p.gym_id is not null then
    raise exception 'fix-rahul-individual-context: expected gym_id=null for % but found gym_id=% (profile id %) — this looks like a REAL gym relationship. Refusing to proceed.', target_email, p.gym_id, p.id;
  end if;

  if p.is_primary is distinct from true then
    raise exception 'fix-rahul-individual-context: expected is_primary=true for % but found is_primary=% (profile id %) — refusing to proceed.', target_email, p.is_primary, p.id;
  end if;

  -- 4. No existing Individual context (redundant with the exactly-one-row
  -- check above given audience=gym was just confirmed, but stated
  -- explicitly per spec).
  perform 1 from public.profiles where user_id = target_user_id and audience = 'individual';
  if found then
    raise exception 'fix-rahul-individual-context: % already has an audience=individual context — refusing to proceed (should be unreachable given the checks above; investigate).', target_email;
  end if;

  -- 5. Dependent-data scan via catalog introspection — every foreign key in
  -- the public schema that references profiles(id), not a hand-maintained
  -- table list. Rows in public.policy_acceptances are the ONE allowlisted,
  -- identity-level exception (see the header comment above for why); rows
  -- in ANY OTHER table still abort the script unmodified.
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
      into dep_cnt
      using p.id;
    if dep_cnt > 0 then
      if fk.table_name = 'policy_acceptances' then
        raise notice 'fix-rahul-individual-context: % row(s) found in public.policy_acceptances (identity-level, allowlisted — preserved unchanged).', dep_cnt;
        allowed_dependent_total := allowed_dependent_total + dep_cnt;
      else
        raise notice 'fix-rahul-individual-context: % UNEXPECTED dependent row(s) found in public.%.% referencing profile id %.', dep_cnt, fk.table_name, fk.column_name, p.id;
        unexpected_dependent_total := unexpected_dependent_total + dep_cnt;
      end if;
    end if;
  end loop;

  if unexpected_dependent_total > 0 then
    raise exception 'fix-rahul-individual-context: % unexpected dependent row(s) found outside the policy_acceptances allowlist (see NOTICEs above for which table(s)) — this profile is NOT safely convertible. Refusing to proceed.', unexpected_dependent_total;
  end if;

  raise notice 'fix-rahul-individual-context: dependency scan passed — % allowlisted policy_acceptances row(s), 0 unexpected rows in any other table.', allowed_dependent_total;

  -- All preconditions verified. Authorize the write: present the exact
  -- credential guard_profile_privileged_columns() already trusts, scoped to
  -- only this transaction (SET LOCAL semantics — Postgres reverts it
  -- automatically at commit or rollback, no second statement required, no
  -- visibility to any other session).
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);

  -- Do not assume it worked — read it back and confirm before relying on
  -- it, using the exact same expression the guard trigger itself evaluates.
  select coalesce(current_setting('request.jwt.claims', true)::json->>'role', '') into claims_readback;
  if claims_readback <> 'service_role' then
    raise exception 'fix-rahul-individual-context: set_config did not take effect as expected (read back "%") — refusing to proceed rather than risk the guard trigger blocking this or an unauthorized write.', claims_readback;
  end if;

  update public.profiles
  set audience = 'individual',
      onboarding_complete = false
  where id = p.id
    and user_id = target_user_id
    and audience = 'gym'
    and role = 'member'
    and gym_id is null;

  get diagnostics updated_rows = row_count;
  if updated_rows <> 1 then
    raise exception 'fix-rahul-individual-context: UPDATE affected % row(s), expected exactly 1 — refusing to treat this as success. Transaction rolls back.', updated_rows;
  end if;

  -- Post-update verification, inside this same transaction — if this
  -- fails, the exception rolls back the UPDATE too.
  select * into v from public.profiles where id = p.id;
  if v.audience is distinct from 'individual'
     or v.role is distinct from 'member'
     or v.gym_id is not null
     or v.is_primary is distinct from true
     or v.onboarding_complete is distinct from false
  then
    raise exception 'fix-rahul-individual-context: post-update verification FAILED (audience=%, role=%, gym_id=%, is_primary=%, onboarding_complete=%) — rolling back.',
      v.audience, v.role, v.gym_id, v.is_primary, v.onboarding_complete;
  end if;

  -- Exactly one profiles row must still exist for this user_id (no second
  -- row was ever created — UPDATE only), which trivially keeps
  -- unique(user_id, audience) and profiles_user_id_primary_uidx satisfied.
  select count(*) into profile_count from public.profiles where user_id = target_user_id;
  if profile_count <> 1 then
    raise exception 'fix-rahul-individual-context: expected exactly 1 profiles row for % after update but found % — rolling back.', target_email, profile_count;
  end if;

  -- The allowlisted policy_acceptances rows must still be exactly what they
  -- were before (preserved unchanged, not touched by this script at all).
  -- Guarded by an existence check rather than a bare table reference — the
  -- dynamic FK scan above only ever counted this table if it genuinely
  -- exists in production's current catalog; this direct re-check must be
  -- equally conditional, not assume it.
  if to_regclass('public.policy_acceptances') is not null then
    select count(*) into dep_cnt from public.policy_acceptances where member_id = p.id;
  else
    dep_cnt := 0;
  end if;
  if dep_cnt <> allowed_dependent_total then
    raise exception 'fix-rahul-individual-context: policy_acceptances row count for profile % changed unexpectedly (was %, now %) — rolling back.', p.id, allowed_dependent_total, dep_cnt;
  end if;

  -- Purely informational fields for the success message — read via
  -- NULL-safe jsonb extraction (never a bare v.subscription_status /
  -- v.plan_tier field reference) so a genuinely unexpected production
  -- schema difference on these two columns can never turn an already-
  -- successful, already-verified conversion into a rolled-back failure at
  -- the very last line.
  raise notice 'fix-rahul-individual-context: SUCCESS — profile id % for % converted to audience=individual, role=member, gym_id=null, is_primary=true, onboarding_complete=false. subscription_status=% and plan_tier=% left untouched (no trial/billing column written). % policy_acceptances row(s) preserved unchanged.',
    p.id, target_email, (to_jsonb(v) ->> 'subscription_status'), (to_jsonb(v) ->> 'plan_tier'), dep_cnt;
end $$;

-- ------------------------------------------------------------
-- Read-only verification to run AFTER this script (separately):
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
-- Confirm no stray second context exists:
--   select id, audience, is_primary from public.profiles
--   where user_id = (select id from auth.users where email = 'rahul99.notifications@gmail.com');
--   -- expected exactly one row.
-- ------------------------------------------------------------

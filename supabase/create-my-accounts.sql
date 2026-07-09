-- ============================================================
-- Vytal — provision your personal account
--   cpt.aryanbhargav@gmail.com  →  super_admin  (also generates its own plans,
--   uncapped, at elite depth — handled in code, no tier/subscription needed)
--
-- STEP 1 (do this FIRST, in the dashboard):
--   Supabase → Authentication → Users → "Add user":
--     • cpt.aryanbhargav@gmail.com — set a password, tick "Auto Confirm User"
--
-- STEP 2: paste and run this whole script in the Supabase SQL editor.
--   It's idempotent and safe to re-run.
-- ============================================================

-- Temporarily lift the profile privilege-guard trigger (added by
-- security-hardening.sql) so we can set the role directly. Skipped automatically
-- if that migration hasn't been applied yet.
do $$
begin
  if exists (select 1 from pg_trigger where tgname = 'trg_guard_profile_columns') then
    alter table public.profiles disable trigger trg_guard_profile_columns;
  end if;
end $$;

-- Super admin, set up so it can also use the fitness side (audience 'individual'
-- so onboarding shows the consumer fields). plan_tier stays null: the app treats
-- a super_admin as uncapped, elite-depth for plan generation.
insert into public.profiles (user_id, gym_id, role, name, email, audience, onboarding_complete)
select u.id, null, 'super_admin', 'Aryan', 'cpt.aryanbhargav@gmail.com', 'individual', false
from auth.users u
where u.email = 'cpt.aryanbhargav@gmail.com'
on conflict (user_id) do update
  set role = 'super_admin',
      audience = 'individual';

-- Re-enable the guard trigger.
do $$
begin
  if exists (select 1 from pg_trigger where tgname = 'trg_guard_profile_columns') then
    alter table public.profiles enable trigger trg_guard_profile_columns;
  end if;
end $$;

-- --- Verify (optional) ---
select email, role, audience, plan_tier, onboarding_complete
from public.profiles
where email = 'cpt.aryanbhargav@gmail.com';
-- ============================================================

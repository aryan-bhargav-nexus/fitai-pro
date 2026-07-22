-- Vytal — fix: handle_new_user() ignores `audience` in raw_user_meta_data.
-- NOT auto-applied — run by hand in the Supabase SQL Editor. Idempotent;
-- safe to re-run.
--
-- Bug: handle_new_user() (the on_auth_user_created AFTER INSERT trigger on
-- auth.users, live definition per supabase/fix-signup-guard-column-drift.sql)
-- never read `audience` out of raw_user_meta_data, so every row it inserts
-- took the public.profiles column default ('gym' — supabase/audience-types.sql)
-- regardless of what the caller intended. That's fine for Gym signups, but it
-- breaks Individual users created through the Supabase Dashboard or the Admin
-- API (`supabase.auth.admin.createUser({ user_metadata: { audience:
-- 'individual' } })`): they always land with audience='gym'.
--
-- Fix: add a `v_audience` local, compute it as
--   coalesce(new.raw_user_meta_data->>'audience', 'gym')
-- and pass it into the INSERT instead of leaving the column to its default.
-- No table, policy, or trigger changes. No other behaviour of the function
-- (name/role resolution, ON CONFLICT target) is altered.
--
-- This re-creates the CURRENT live definition of handle_new_user()
-- (supabase/fix-signup-guard-column-drift.sql's version, the most recent
-- create-or-replace and the one actually installed) with only the audience
-- selection changed from a fixed whitelist to a plain metadata passthrough.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
as $$
declare
  v_audience text;
begin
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

-- No trigger re-creation needed — on_auth_user_created already points at
-- public.handle_new_user() by name; create-or-replace swaps the body in
-- place for the existing trigger.

-- ------------------------------------------------------------
-- Verify afterwards with:
--   select pg_get_functiondef('public.handle_new_user()'::regprocedure);
--
-- Case 1 — Admin API / Dashboard "Add User" with metadata {}
--   => one public.profiles row, audience='gym', role='member' (unchanged).
--
-- Case 2 — Admin API / Dashboard "Add User" with metadata {"audience":"individual"}
--   => one public.profiles row, audience='individual', role='member'.
--
-- Case 3 — existing self-serve app signup flows (which already pass
--   audience in user_metadata, e.g. app/api/signup-individual/route.ts)
--   => unchanged: same row is created/updated as before.
-- ------------------------------------------------------------

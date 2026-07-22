-- Vytal — hotfix: handle_new_user() ON CONFLICT target is stale.
-- NOT auto-applied — run by hand in the Supabase SQL Editor. Safe to re-run.
--
-- Bug: new auth-user signups have been failing with Postgres 42P10 ("there
-- is no unique or exclusion constraint matching the ON CONFLICT
-- specification"). handle_new_user() (the on_auth_user_created trigger on
-- auth.users) does `insert into public.profiles (...) on conflict (user_id)
-- do nothing`. That matched fine against the original single-column
-- `unique(user_id)` constraint on profiles — but supabase/multi-product-
-- identity.sql (Phase 6.6) intentionally DROPPED that blanket constraint (to
-- allow one auth identity to hold multiple profiles rows, one per product
-- audience) and replaced it with a partial unique index
-- (profiles_user_id_primary_uidx, user_id where is_primary = true) and a
-- composite unique constraint (profiles_user_id_audience_key, on (user_id,
-- audience)). Neither matches a bare `ON CONFLICT (user_id)` target, so
-- Postgres rejects it outright. That migration updated get_my_role() /
-- get_my_gym_id() / get_my_profile_id() for the new multi-row world but
-- never touched this trigger, so it has been latent-broken since Phase 6.6
-- shipped, only now surfacing as new-signup failures.
--
-- Fix: handle_new_user() never sets `audience` explicitly, so every row it
-- inserts takes the column default ('gym' — supabase/audience-types.sql), an
-- always-populated value. `(user_id, audience)` is therefore an exact match
-- for profiles_user_id_audience_key, with identical semantics to the
-- original clause ("do nothing if this exact new-user row already exists").
-- This is the only change — no other behavior of the function is altered.
--
-- This re-creates the CURRENT live definition of handle_new_user()
-- (supabase/plan-versioning.sql's version, which supersedes
-- supabase/schema.sql's original via create-or-replace and is the one
-- actually installed) with only that one-token fix applied.
-- Update (see supabase/fix-handle-new-user-audience-metadata.sql): this
-- definition now also reads `audience` from raw_user_meta_data instead of
-- relying on the column default, so it stays consistent with the live
-- function. That is a separate, later change — nothing in this file's
-- original ON CONFLICT fix is altered.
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
--   -- expected: body ends with "on conflict (user_id, audience) do nothing;"
--
-- Then confirm a real signup succeeds (Supabase Dashboard -> Authentication
-- -> Users -> Add User with a throwaway email, or a real signup through the
-- app), and that it produces exactly one public.profiles row with
-- audience='gym', is_primary=true, role per raw_user_meta_data as before.
-- ------------------------------------------------------------

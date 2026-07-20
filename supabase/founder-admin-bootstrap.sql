-- Vytal — Founder admin product-context bootstrap (Phase 6.6 Part 16).
-- NOT auto-applied — run by hand, and only AFTER supabase/multi-product-identity.sql
-- (this depends on the admin_product_contexts table it creates).
--
-- Grants cpt.aryanbhargav@gmail.com the Trainer and Individual admin
-- product contexts, WITHOUT touching their existing Gym super_admin
-- profiles row in any way — role, audience, gym_id on that row are never
-- read, written, or referenced by this script. Idempotent (safe to re-run).
-- Fails safely (a clean no-op with a raised NOTICE, not an error, not a
-- partial write) if the identity doesn't exist yet in auth.users, OR if
-- supabase/multi-product-identity.sql hasn't been applied yet.
--
-- Phase 6.7 hotfix — RUN THIS FILE ON ITS OWN, in its own SQL Editor
-- execution, never pasted into the same query window as
-- multi-product-identity.sql (or any other migration). Supabase's SQL
-- Editor sends a whole pasted script to Postgres as ONE implicit
-- transaction (standard multi-statement simple-query-protocol behavior);
-- if two files are concatenated and the earlier one contains a statement
-- that isn't safe to re-run (as multi-product-identity.sql's RLS-policy
-- block used to — see that file's Phase 6.7 hotfix comment), the failure
-- aborts the ENTIRE batch, including whatever this file would have done,
-- and nothing from either file is committed. This file has no way to
-- detect that from inside its own `do $$ ... $$` block, so the guard has
-- to be "run it alone."
do $$
declare
  founder_id uuid;
begin
  -- Phase 6.7 hotfix — verify the dependency this file's header already
  -- documents, instead of failing with a raw "relation does not exist"
  -- error if it's ever run before multi-product-identity.sql.
  if to_regclass('public.admin_product_contexts') is null then
    raise notice 'founder-admin-bootstrap: public.admin_product_contexts does not exist yet — run supabase/multi-product-identity.sql first (on its own, in a separate execution), then re-run this file. Nothing granted, nothing changed.';
    return;
  end if;

  select id into founder_id from auth.users where email = 'cpt.aryanbhargav@gmail.com' limit 1;

  if founder_id is null then
    raise notice 'founder-admin-bootstrap: no auth.users row for cpt.aryanbhargav@gmail.com — nothing granted, nothing changed. Re-run this script after that identity exists.';
    return;
  end if;

  insert into public.admin_product_contexts (user_id, product, granted_by)
  values
    (founder_id, 'trainer', founder_id),
    (founder_id, 'individual', founder_id)
  on conflict (user_id, product) do nothing;

  raise notice 'founder-admin-bootstrap: Trainer and Individual admin product contexts ensured for %', founder_id;
end $$;

-- Verify afterwards with:
--   select * from public.admin_product_contexts where user_id = (select id from auth.users where email = 'cpt.aryanbhargav@gmail.com');
-- Verify the existing Gym super_admin row is untouched with:
--   select role, audience, gym_id from public.profiles where user_id = (select id from auth.users where email = 'cpt.aryanbhargav@gmail.com');
--   -- expected, unchanged from before this script: role='super_admin', audience='individual', gym_id=null

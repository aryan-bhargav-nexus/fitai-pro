-- ============================================================
-- Vytal — Security hardening migration
-- Paste this whole file into the Supabase SQL editor (project vurfbjsweattpiswmoft) and run.
-- Idempotent: safe to run more than once.
-- ============================================================

-- ------------------------------------------------------------
-- 1. PROFILES: stop members from editing privileged columns
--    RLS still lets a user update their OWN row (needed for onboarding),
--    but this trigger blocks changes to role / billing / org fields
--    unless the caller is the service role (backend) or a super_admin.
--    Fixes the self-promotion-to-super_admin + free-tier-bypass hole.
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
  -- Backend (service_role key) bypasses RLS entirely and is trusted.
  if caller_role = 'service_role' then
    return new;
  end if;

  -- A genuine super_admin may manage anything.
  if public.get_my_role() = 'super_admin' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    -- A self-serve caller may only ever create a plain member row for themselves.
    new.role := 'member';
    new.plan_tier := coalesce(new.plan_tier, 'free');
    new.member_cap := null;
    new.subscription_status := 'inactive';
    new.razorpay_customer_id := null;
    new.razorpay_subscription_id := null;
    new.current_period_end := null;
    return new;
  end if;

  -- UPDATE: forbid any change to protected columns.
  if new.role                     is distinct from old.role
     or new.plan_tier             is distinct from old.plan_tier
     or new.member_cap            is distinct from old.member_cap
     or new.subscription_status   is distinct from old.subscription_status
     or new.razorpay_customer_id  is distinct from old.razorpay_customer_id
     or new.razorpay_subscription_id is distinct from old.razorpay_subscription_id
     or new.current_period_end    is distinct from old.current_period_end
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

-- Same protection for the gyms table (org billing/status lives here).
create or replace function public.guard_gym_privileged_columns()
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

  if tg_op = 'UPDATE' then
    if new.plan_tier                is distinct from old.plan_tier
       or new.member_cap            is distinct from old.member_cap
       or new.subscription_status   is distinct from old.subscription_status
       or new.razorpay_customer_id  is distinct from old.razorpay_customer_id
       or new.razorpay_subscription_id is distinct from old.razorpay_subscription_id
       or new.current_period_end    is distinct from old.current_period_end
       or new.owner_id              is distinct from old.owner_id
       or new.status                is distinct from old.status
       or new.type                  is distinct from old.type
    then
      raise exception 'Not allowed to modify protected gym fields';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_gym_columns on public.gyms;
create trigger trg_guard_gym_columns
  before insert or update on public.gyms
  for each row execute function public.guard_gym_privileged_columns();

-- ------------------------------------------------------------
-- 2. AI PROMPTS: system prompts are IP — restrict reads to super_admin.
--    The chat + generate-plans routes read these with the SERVICE role,
--    which bypasses RLS, so this does not break plan/chat generation.
-- ------------------------------------------------------------
drop policy if exists "Anyone authenticated can read prompts" on public.ai_prompts;
-- (The "Super admin manages prompts" policy already covers admin reads.)

-- ------------------------------------------------------------
-- 3. STORAGE: make the InBody bucket private and owner-scoped.
--    Health data (body scans) must not be world-readable.
--    Files are named 'inbody/<authUserId>-<...>' so we match the prefix.
-- ------------------------------------------------------------
update storage.buckets set public = false where id = 'inbody-images';

-- Pre-hardening policy names (dropped so their broader/looser rules never
-- coexist with the owner-scoped ones below).
drop policy if exists "Authenticated users can upload inbody images" on storage.objects;
drop policy if exists "Anyone can view inbody images" on storage.objects;
drop policy if exists "Users can delete their own inbody images" on storage.objects;
-- Phase 6.7 hotfix — this block previously dropped only the pre-hardening
-- names above, not the three names it actually creates below, so a second
-- run of this file (already applied once) failed with `policy "Users
-- upload own inbody images" for table "objects" already exists` — the same
-- non-idempotency bug found and fixed in supabase/multi-product-identity.sql
-- (see that file's Phase 6.7 hotfix comment). Fixed the same way: drop each
-- policy this block creates before re-creating it. The `using`/`with check`
-- conditions below are byte-for-byte unchanged — re-creating them is
-- security-equivalent, never weaker.
drop policy if exists "Users upload own inbody images" on storage.objects;
drop policy if exists "Users read own inbody images" on storage.objects;
drop policy if exists "Users delete own inbody images" on storage.objects;

-- Upload: only into your own <authUserId>-prefixed path.
create policy "Users upload own inbody images"
  on storage.objects for insert
  with check (
    bucket_id = 'inbody-images'
    and auth.uid() is not null
    and name like 'inbody/' || auth.uid()::text || '-%'
  );

-- Read: owner only (backend/service role bypasses RLS and issues signed URLs).
create policy "Users read own inbody images"
  on storage.objects for select
  using (
    bucket_id = 'inbody-images'
    and name like 'inbody/' || auth.uid()::text || '-%'
  );

-- Delete: owner only.
create policy "Users delete own inbody images"
  on storage.objects for delete
  using (
    bucket_id = 'inbody-images'
    and name like 'inbody/' || auth.uid()::text || '-%'
  );

-- ------------------------------------------------------------
-- 4. RATE LIMITING: backing table for per-IP throttles on public
--    endpoints (signup). No RLS policies => only the service role
--    (backend) can read/write it.
-- ------------------------------------------------------------
create table if not exists public.rate_limits (
  id         bigserial primary key,
  bucket     text not null,
  created_at timestamptz not null default now()
);
create index if not exists rate_limits_bucket_idx on public.rate_limits(bucket, created_at);
alter table public.rate_limits enable row level security;

-- ============================================================
-- End of hardening migration.
-- ============================================================

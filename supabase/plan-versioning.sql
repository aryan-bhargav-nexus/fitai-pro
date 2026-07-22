-- Vytal Phase 1: Plan Versioning, Member Events, Trainer Role
-- Run this in Supabase SQL Editor AFTER schema.sql

-- ============================================================
-- 1. ADD TRAINER ROLE TO PROFILES
-- ============================================================

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('super_admin', 'gym_owner', 'trainer', 'member'));

-- Allow the auto-create trigger to honour a 'trainer' role from user metadata
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
as $$
declare
  v_audience text;
begin
  -- Read the intended audience from signup metadata so Individual users
  -- created via the Dashboard/Admin API (not just self-serve app routes)
  -- land with the right audience. Falls back to 'gym', same as before.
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

-- ============================================================
-- 2. PLAN VERSIONS TABLE
-- ============================================================

create table if not exists public.plan_versions (
  id              uuid primary key default uuid_generate_v4(),
  plan_id         uuid not null references public.plans(id) on delete cascade,
  member_id       uuid not null references public.profiles(id) on delete cascade,
  version_number  integer not null,
  trainer_assessment text,
  workout_plan    text,
  nutrition_plan  text,
  change_source   text not null default 'gym_owner'
                  check (change_source in ('ai_generation','gym_owner','trainer','super_admin','ai_recommendation')),
  change_reason   text,
  created_by      uuid references public.profiles(id) on delete set null,
  created_at      timestamptz not null default now(),
  unique (plan_id, version_number)
);

create index if not exists idx_plan_versions_plan_id
  on public.plan_versions(plan_id, version_number desc);
create index if not exists idx_plan_versions_member_id
  on public.plan_versions(member_id, created_at desc);

-- ============================================================
-- 3. MEMBER EVENTS TABLE
-- ============================================================

create table if not exists public.member_events (
  id          uuid primary key default uuid_generate_v4(),
  member_id   uuid not null references public.profiles(id) on delete cascade,
  gym_id      uuid references public.gyms(id) on delete set null,
  event_type  text not null,
  event_data  jsonb,
  created_at  timestamptz not null default now()
);

create index if not exists idx_member_events_member
  on public.member_events(member_id, created_at desc);
create index if not exists idx_member_events_gym
  on public.member_events(gym_id, event_type, created_at desc);

-- ============================================================
-- 4. ROW LEVEL SECURITY ON NEW TABLES
-- ============================================================

alter table public.plan_versions enable row level security;
alter table public.member_events  enable row level security;

-- plan_versions: members see their own; gym staff see their gym's; admin sees all
drop policy if exists "Members can view own plan versions" on public.plan_versions;
create policy "Members can view own plan versions"
  on public.plan_versions for select
  using (member_id = get_my_profile_id());

drop policy if exists "Gym staff can view their members plan versions" on public.plan_versions;
create policy "Gym staff can view their members plan versions"
  on public.plan_versions for select
  using (
    get_my_role() in ('gym_owner', 'trainer')
    and exists (
      select 1 from public.profiles p
      where p.id = plan_versions.member_id
      and p.gym_id = get_my_gym_id()
    )
  );

drop policy if exists "Super admin full access on plan_versions" on public.plan_versions;
create policy "Super admin full access on plan_versions"
  on public.plan_versions for all
  using (get_my_role() = 'super_admin');

-- member_events: members see their own; gym staff see their gym's; admin sees all
drop policy if exists "Members can view own events" on public.member_events;
create policy "Members can view own events"
  on public.member_events for select
  using (member_id = get_my_profile_id());

drop policy if exists "Gym staff can view their gym events" on public.member_events;
create policy "Gym staff can view their gym events"
  on public.member_events for select
  using (
    get_my_role() in ('gym_owner', 'trainer')
    and gym_id = get_my_gym_id()
  );

drop policy if exists "Super admin full access on member_events" on public.member_events;
create policy "Super admin full access on member_events"
  on public.member_events for all
  using (get_my_role() = 'super_admin');

-- ============================================================
-- 5. UPDATE EXISTING POLICIES TO INCLUDE TRAINERS
-- ============================================================

-- profiles: trainers in the same gym can SELECT member profiles
drop policy if exists "Gym owners can view their gym members" on public.profiles;
drop policy if exists "Gym staff can view their gym members" on public.profiles;
create policy "Gym staff can view their gym members"
  on public.profiles for select
  using (
    get_my_role() in ('gym_owner', 'trainer')
    and gym_id = get_my_gym_id()
  );

-- plans: trainers can SELECT their gym's plans
drop policy if exists "Gym owners can view their members plans" on public.plans;
drop policy if exists "Gym staff can view their members plans" on public.plans;
create policy "Gym staff can view their members plans"
  on public.plans for select
  using (
    get_my_role() in ('gym_owner', 'trainer')
    and exists (
      select 1 from public.profiles p
      where p.id = plans.member_id
      and p.gym_id = get_my_gym_id()
    )
  );

-- inbody_reports: trainers can SELECT their gym's members' reports
drop policy if exists "Gym owners can view their members inbody" on public.inbody_reports;
drop policy if exists "Gym staff can view their members inbody" on public.inbody_reports;
create policy "Gym staff can view their members inbody"
  on public.inbody_reports for select
  using (
    get_my_role() in ('gym_owner', 'trainer')
    and exists (
      select 1 from public.profiles p
      where p.id = inbody_reports.member_id
      and p.gym_id = get_my_gym_id()
    )
  );

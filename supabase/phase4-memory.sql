-- Vytal Phase 4: Memory Snapshots, AI Adaptation Requests
-- Run in Supabase SQL Editor after phase3-gamification.sql

-- ============================================================
-- 1. VYTAL MEMORY SNAPSHOTS
-- ============================================================

create table if not exists public.vytal_memory_snapshots (
  id            uuid primary key default uuid_generate_v4(),
  member_id     uuid not null references public.profiles(id) on delete cascade,
  snapshot_text text not null,
  generated_at  timestamptz not null default now()
);

create index if not exists idx_memory_member
  on public.vytal_memory_snapshots(member_id, generated_at desc);

-- ============================================================
-- 2. AI ADAPTATION REQUESTS
-- ============================================================

create table if not exists public.ai_adaptation_requests (
  id               uuid primary key default uuid_generate_v4(),
  member_id        uuid not null references public.profiles(id) on delete cascade,
  gym_id           uuid references public.gyms(id) on delete set null,
  plan_id          uuid references public.plans(id) on delete set null,
  adaptation_level integer not null default 2 check (adaptation_level in (1, 2)),
  proposal_text    text not null,
  proposed_changes jsonb,
  status           text not null default 'pending'
                   check (status in ('pending', 'approved', 'rejected', 'applied')),
  reviewed_by      uuid references public.profiles(id) on delete set null,
  reviewed_at      timestamptz,
  applied_at       timestamptz,
  created_at       timestamptz not null default now()
);

create index if not exists idx_adaptation_gym_pending
  on public.ai_adaptation_requests(gym_id, status, created_at desc);

create index if not exists idx_adaptation_member
  on public.ai_adaptation_requests(member_id, created_at desc);

-- ============================================================
-- 3. ROW LEVEL SECURITY
-- ============================================================

alter table public.vytal_memory_snapshots   enable row level security;
alter table public.ai_adaptation_requests   enable row level security;

-- memory snapshots
drop policy if exists "Members view own memory" on public.vytal_memory_snapshots;
create policy "Members view own memory"
  on public.vytal_memory_snapshots for select
  using (member_id = get_my_profile_id());

drop policy if exists "Gym staff view member memory" on public.vytal_memory_snapshots;
create policy "Gym staff view member memory"
  on public.vytal_memory_snapshots for select
  using (
    get_my_role() in ('gym_owner', 'trainer')
    and exists (
      select 1 from public.profiles p
      where p.id = vytal_memory_snapshots.member_id and p.gym_id = get_my_gym_id()
    )
  );

drop policy if exists "Super admin on memory" on public.vytal_memory_snapshots;
create policy "Super admin on memory"
  on public.vytal_memory_snapshots for all using (get_my_role() = 'super_admin');

-- ai_adaptation_requests
drop policy if exists "Members view own adaptation requests" on public.ai_adaptation_requests;
create policy "Members view own adaptation requests"
  on public.ai_adaptation_requests for select
  using (member_id = get_my_profile_id());

drop policy if exists "Gym staff manage adaptation requests" on public.ai_adaptation_requests;
create policy "Gym staff manage adaptation requests"
  on public.ai_adaptation_requests for all
  using (get_my_role() in ('gym_owner', 'trainer') and gym_id = get_my_gym_id());

drop policy if exists "Super admin on adaptation" on public.ai_adaptation_requests;
create policy "Super admin on adaptation"
  on public.ai_adaptation_requests for all using (get_my_role() = 'super_admin');

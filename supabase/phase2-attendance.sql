-- Vytal Phase 2: QR Attendance, Vytal Score Cache
-- Run in Supabase SQL Editor after plan-versioning.sql

-- ============================================================
-- 1. ATTENDANCE LOGS
-- ============================================================

create table if not exists public.attendance_logs (
  id          uuid primary key default uuid_generate_v4(),
  member_id   uuid not null references public.profiles(id) on delete cascade,
  gym_id      uuid not null references public.gyms(id) on delete cascade,
  check_in_at timestamptz not null default now(),
  -- Calendar day (UTC) of the check-in, STORED so the daily-dedup unique index
  -- can be built on plain columns. A timestamptz->date cast is only STABLE (it
  -- depends on the session TimeZone), so Postgres rejects it inside an index
  -- expression ("must be marked IMMUTABLE"). A column default has no such rule,
  -- so we compute the UTC day here at insert time instead.
  check_in_date date not null default ((now() at time zone 'utc')::date),
  method      text not null default 'qr' check (method in ('qr', 'manual')),
  qr_token_id uuid
);

-- One check-in per member per calendar day (UTC) — indexed on plain columns,
-- so there is no function in the index expression.
create unique index if not exists idx_attendance_daily_dedup
  on public.attendance_logs(member_id, check_in_date);

create index if not exists idx_attendance_member
  on public.attendance_logs(member_id, check_in_at desc);

create index if not exists idx_attendance_gym
  on public.attendance_logs(gym_id, check_in_at desc);

-- ============================================================
-- 2. QR TOKENS (60-second rotating tokens)
-- ============================================================

create table if not exists public.qr_tokens (
  id         uuid primary key default uuid_generate_v4(),
  gym_id     uuid not null references public.gyms(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_qr_tokens_gym
  on public.qr_tokens(gym_id, expires_at desc);

-- Auto-clean old tokens (optional: can run periodically)
-- Tokens older than 1 day can be deleted safely

-- ============================================================
-- 3. VYTAL SCORE CACHE (recomputed on check-in / plan gen, 1h TTL)
-- ============================================================

create table if not exists public.vytal_score_cache (
  member_id       uuid primary key references public.profiles(id) on delete cascade,
  total_score     integer not null default 0,
  attendance_score integer not null default 0,
  progress_score  integer not null default 0,
  nutrition_score integer not null default 0,
  workout_score   integer not null default 0,
  checkin_score   integer not null default 0,
  computed_at     timestamptz not null default now()
);

-- ============================================================
-- 4. ROW LEVEL SECURITY
-- ============================================================

alter table public.attendance_logs   enable row level security;
alter table public.qr_tokens         enable row level security;
alter table public.vytal_score_cache enable row level security;

-- attendance_logs
drop policy if exists "Members can view own attendance" on public.attendance_logs;
create policy "Members can view own attendance"
  on public.attendance_logs for select
  using (member_id = get_my_profile_id());

drop policy if exists "Members can insert own attendance" on public.attendance_logs;
create policy "Members can insert own attendance"
  on public.attendance_logs for insert
  with check (member_id = get_my_profile_id());

drop policy if exists "Gym staff can view attendance" on public.attendance_logs;
create policy "Gym staff can view attendance"
  on public.attendance_logs for select
  using (get_my_role() in ('gym_owner', 'trainer') and gym_id = get_my_gym_id());

drop policy if exists "Super admin on attendance" on public.attendance_logs;
create policy "Super admin on attendance"
  on public.attendance_logs for all
  using (get_my_role() = 'super_admin');

-- qr_tokens: gym staff manage; all authenticated can read (to validate)
drop policy if exists "Gym staff manage qr tokens" on public.qr_tokens;
create policy "Gym staff manage qr tokens"
  on public.qr_tokens for all
  using (get_my_role() in ('gym_owner', 'trainer') and gym_id = get_my_gym_id());

drop policy if exists "Authenticated can read qr tokens" on public.qr_tokens;
create policy "Authenticated can read qr tokens"
  on public.qr_tokens for select
  using (auth.uid() is not null);

-- vytal_score_cache
drop policy if exists "Members can view own score" on public.vytal_score_cache;
create policy "Members can view own score"
  on public.vytal_score_cache for select
  using (member_id = get_my_profile_id());

drop policy if exists "Gym staff can view member scores" on public.vytal_score_cache;
create policy "Gym staff can view member scores"
  on public.vytal_score_cache for select
  using (
    get_my_role() in ('gym_owner', 'trainer')
    and exists (
      select 1 from public.profiles p
      where p.id = vytal_score_cache.member_id and p.gym_id = get_my_gym_id()
    )
  );

drop policy if exists "Super admin on scores" on public.vytal_score_cache;
create policy "Super admin on scores"
  on public.vytal_score_cache for all
  using (get_my_role() = 'super_admin');

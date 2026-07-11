-- Vytal Phases 2-4 — combined & fixed (no functional indexes)
-- Paste this whole file into the Supabase SQL editor and Run once.
-- Order: attendance -> gamification -> memory. Safe to re-run (idempotent).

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


-- Vytal Phase 3: Streaks, Badges, Gamification
-- Run in Supabase SQL Editor after phase2-attendance.sql

-- ============================================================
-- 1. STREAKS
-- ============================================================

create table if not exists public.streaks (
  member_id         uuid primary key references public.profiles(id) on delete cascade,
  current_streak    integer not null default 0,
  longest_streak    integer not null default 0,
  last_checkin_date date,
  updated_at        timestamptz not null default now()
);

-- ============================================================
-- 2. BADGE CATALOG
-- ============================================================

create table if not exists public.badges (
  code        text primary key,
  name        text not null,
  description text not null,
  icon_emoji  text not null,
  category    text not null default 'achievement'
              check (category in ('attendance', 'progress', 'milestone', 'streak'))
);

insert into public.badges (code, name, description, icon_emoji, category) values
  ('first_checkin',   'First Step',        'Completed your first gym check-in',           '👣', 'milestone'),
  ('streak_3',        'On a Roll',         'Checked in 3 days in a row',                  '🔥', 'streak'),
  ('streak_7',        'Week Warrior',      'Checked in 7 days in a row',                  '⚡', 'streak'),
  ('streak_30',       'Iron Habit',        'Checked in 30 days in a row',                 '🏆', 'streak'),
  ('first_scan',      'Body Scanner',      'Completed your first InBody scan',            '📊', 'milestone'),
  ('plan_received',   'Game Plan',         'Received your personalised AI training plan', '📋', 'milestone'),
  ('checkins_10',     'Regular',           'Checked in 10 times total',                   '✅', 'attendance'),
  ('checkins_50',     'Veteran',           'Checked in 50 times total',                   '🎖️', 'attendance'),
  ('checkins_100',    'Century',           'Checked in 100 times total',                  '💯', 'attendance'),
  ('inbody_improved', 'Progress Unlocked', 'Improved your InBody score since last scan',  '📈', 'progress')
on conflict (code) do nothing;

-- ============================================================
-- 3. MEMBER BADGES (earned)
-- ============================================================

create table if not exists public.member_badges (
  id         uuid primary key default uuid_generate_v4(),
  member_id  uuid not null references public.profiles(id) on delete cascade,
  badge_code text not null references public.badges(code),
  earned_at  timestamptz not null default now(),
  unique (member_id, badge_code)
);

create index if not exists idx_member_badges_member
  on public.member_badges(member_id, earned_at desc);

-- ============================================================
-- 4. GYM CHALLENGES
-- ============================================================

create table if not exists public.gym_challenges (
  id            uuid primary key default uuid_generate_v4(),
  gym_id        uuid not null references public.gyms(id) on delete cascade,
  title         text not null,
  description   text,
  target_metric text not null default 'checkins'
                check (target_metric in ('checkins', 'streak', 'inbody_score')),
  target_value  integer not null default 10,
  start_date    date not null,
  end_date      date not null,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now()
);

create table if not exists public.challenge_members (
  id           uuid primary key default uuid_generate_v4(),
  challenge_id uuid not null references public.gym_challenges(id) on delete cascade,
  member_id    uuid not null references public.profiles(id) on delete cascade,
  current_value integer not null default 0,
  completed_at  timestamptz,
  unique (challenge_id, member_id)
);

create index if not exists idx_challenge_members
  on public.challenge_members(challenge_id, current_value desc);

-- ============================================================
-- 5. ROW LEVEL SECURITY
-- ============================================================

alter table public.streaks           enable row level security;
alter table public.badges            enable row level security;
alter table public.member_badges     enable row level security;
alter table public.gym_challenges    enable row level security;
alter table public.challenge_members enable row level security;

-- streaks
drop policy if exists "Members view own streak" on public.streaks;
create policy "Members view own streak"
  on public.streaks for select using (member_id = get_my_profile_id());

drop policy if exists "Gym staff view member streaks" on public.streaks;
create policy "Gym staff view member streaks"
  on public.streaks for select
  using (
    get_my_role() in ('gym_owner', 'trainer')
    and exists (select 1 from public.profiles p where p.id = streaks.member_id and p.gym_id = get_my_gym_id())
  );

drop policy if exists "Super admin on streaks" on public.streaks;
create policy "Super admin on streaks"
  on public.streaks for all using (get_my_role() = 'super_admin');

-- badges catalog: all authenticated users can read
drop policy if exists "All authenticated read badges" on public.badges;
create policy "All authenticated read badges"
  on public.badges for select using (auth.uid() is not null);

-- member_badges
drop policy if exists "Members view own badges" on public.member_badges;
create policy "Members view own badges"
  on public.member_badges for select using (member_id = get_my_profile_id());

drop policy if exists "Gym staff view member badges" on public.member_badges;
create policy "Gym staff view member badges"
  on public.member_badges for select
  using (
    get_my_role() in ('gym_owner', 'trainer')
    and exists (select 1 from public.profiles p where p.id = member_badges.member_id and p.gym_id = get_my_gym_id())
  );

drop policy if exists "Super admin on member badges" on public.member_badges;
create policy "Super admin on member badges"
  on public.member_badges for all using (get_my_role() = 'super_admin');

-- gym_challenges: gym staff manage; members read their gym's active challenges
drop policy if exists "Gym staff manage challenges" on public.gym_challenges;
create policy "Gym staff manage challenges"
  on public.gym_challenges for all
  using (get_my_role() in ('gym_owner', 'trainer') and gym_id = get_my_gym_id());

drop policy if exists "Members read active challenges" on public.gym_challenges;
create policy "Members read active challenges"
  on public.gym_challenges for select
  using (
    is_active = true
    and exists (select 1 from public.profiles p where p.id = get_my_profile_id() and p.gym_id = gym_challenges.gym_id)
  );

-- challenge_members
drop policy if exists "Members view own challenge progress" on public.challenge_members;
create policy "Members view own challenge progress"
  on public.challenge_members for select using (member_id = get_my_profile_id());

drop policy if exists "Gym staff view challenge members" on public.challenge_members;
create policy "Gym staff view challenge members"
  on public.challenge_members for all
  using (
    get_my_role() in ('gym_owner', 'trainer')
    and exists (
      select 1 from public.gym_challenges gc
      where gc.id = challenge_members.challenge_id and gc.gym_id = get_my_gym_id()
    )
  );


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

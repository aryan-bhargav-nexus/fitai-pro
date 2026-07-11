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

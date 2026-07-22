-- FitAI Pro — Complete Supabase Schema
-- Run this entire file in your Supabase SQL Editor

-- ============================================================
-- EXTENSIONS
-- ============================================================
create extension if not exists "uuid-ossp";

-- ============================================================
-- TABLES
-- ============================================================

-- Gyms
create table if not exists public.gyms (
  id          uuid primary key default uuid_generate_v4(),
  name        text not null,
  owner_id    uuid not null references auth.users(id) on delete cascade,
  status      text not null default 'active' check (status in ('active', 'inactive')),
  created_at  timestamptz not null default now()
);

-- Profiles (all users: super_admin, gym_owner, member)
create table if not exists public.profiles (
  id                      uuid primary key default uuid_generate_v4(),
  user_id                 uuid not null unique references auth.users(id) on delete cascade,
  gym_id                  uuid references public.gyms(id) on delete set null,
  role                    text not null default 'member' check (role in ('super_admin', 'gym_owner', 'member')),
  name                    text not null,
  email                   text not null,
  age                     integer,
  gender                  text check (gender in ('male', 'female', 'other')),
  primary_goal            text check (primary_goal in ('fat_loss', 'muscle_gain', 'strength', 'fitness')),
  training_experience     text check (training_experience in ('beginner', 'intermediate', 'advanced')),
  days_available          integer check (days_available between 1 and 7),
  dietary_preference      text check (dietary_preference in ('vegetarian', 'vegan', 'eggetarian', 'non_vegetarian')),
  injury_history          text,
  medical_considerations  text,
  onboarding_complete     boolean not null default false,
  created_at              timestamptz not null default now()
);

-- InBody reports
create table if not exists public.inbody_reports (
  id                   uuid primary key default uuid_generate_v4(),
  member_id            uuid not null references public.profiles(id) on delete cascade,
  image_url            text not null,
  weight_kg            numeric(5,2),
  smm_kg               numeric(5,2),
  body_fat_percentage  numeric(5,2),
  bmi                  numeric(5,2),
  bmr_kcal             integer,
  visceral_fat         numeric(4,1),
  inbody_score         integer,
  created_at           timestamptz not null default now()
);

-- Plans (assessment + workout + nutrition)
create table if not exists public.plans (
  id                  uuid primary key default uuid_generate_v4(),
  member_id           uuid not null references public.profiles(id) on delete cascade,
  trainer_assessment  text not null,
  workout_plan        text not null,
  nutrition_plan      text not null,
  generated_at        timestamptz not null default now()
);

-- Chat messages
create table if not exists public.chat_messages (
  id          uuid primary key default uuid_generate_v4(),
  member_id   uuid not null references public.profiles(id) on delete cascade,
  role        text not null check (role in ('user', 'assistant')),
  content     text not null,
  created_at  timestamptz not null default now()
);

-- AI Prompts (editable by super admin)
create table if not exists public.ai_prompts (
  id             uuid primary key default uuid_generate_v4(),
  name           text not null unique,
  system_prompt  text not null,
  created_at     timestamptz not null default now()
);

-- ============================================================
-- INDEXES
-- ============================================================
create index if not exists idx_profiles_user_id on public.profiles(user_id);
create index if not exists idx_profiles_gym_id on public.profiles(gym_id);
create index if not exists idx_inbody_member_id on public.inbody_reports(member_id);
create index if not exists idx_plans_member_id on public.plans(member_id);
create index if not exists idx_chat_member_id on public.chat_messages(member_id);

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================
alter table public.gyms enable row level security;
alter table public.profiles enable row level security;
alter table public.inbody_reports enable row level security;
alter table public.plans enable row level security;
alter table public.chat_messages enable row level security;
alter table public.ai_prompts enable row level security;

-- Helper function: get the role of the current user
create or replace function public.get_my_role()
returns text
language sql security definer stable
as $$
  select role from public.profiles where user_id = auth.uid() limit 1;
$$;

-- Helper function: get the gym_id of the current user
create or replace function public.get_my_gym_id()
returns uuid
language sql security definer stable
as $$
  select gym_id from public.profiles where user_id = auth.uid() limit 1;
$$;

-- Helper function: get the profiles.id of the current user
-- (inbody_reports / plans / chat_messages use profiles.id as member_id, not auth.uid())
create or replace function public.get_my_profile_id()
returns uuid
language sql security definer stable
as $$
  select id from public.profiles where user_id = auth.uid() limit 1;
$$;

-- ============================================================
-- GYMS POLICIES
-- ============================================================
drop policy if exists "Super admin full access on gyms" on public.gyms;
create policy "Super admin full access on gyms"
  on public.gyms for all
  using (get_my_role() = 'super_admin');

drop policy if exists "Gym owners can view their gym" on public.gyms;
create policy "Gym owners can view their gym"
  on public.gyms for select
  using (owner_id = auth.uid() or get_my_gym_id() = id);

-- ============================================================
-- PROFILES POLICIES
-- ============================================================
drop policy if exists "Super admin full access on profiles" on public.profiles;
create policy "Super admin full access on profiles"
  on public.profiles for all
  using (get_my_role() = 'super_admin');

drop policy if exists "Users can view and update their own profile" on public.profiles;
create policy "Users can view and update their own profile"
  on public.profiles for all
  using (user_id = auth.uid());

drop policy if exists "Gym owners can view their gym members" on public.profiles;
create policy "Gym owners can view their gym members"
  on public.profiles for select
  using (
    get_my_role() = 'gym_owner'
    and gym_id = get_my_gym_id()
  );

-- ============================================================
-- INBODY REPORTS POLICIES
-- ============================================================
drop policy if exists "Super admin full access on inbody" on public.inbody_reports;
create policy "Super admin full access on inbody"
  on public.inbody_reports for all
  using (get_my_role() = 'super_admin');

drop policy if exists "Members can view own inbody" on public.inbody_reports;
create policy "Members can view own inbody"
  on public.inbody_reports for select
  using (member_id = get_my_profile_id());

drop policy if exists "Gym owners can view their members inbody" on public.inbody_reports;
create policy "Gym owners can view their members inbody"
  on public.inbody_reports for select
  using (
    get_my_role() = 'gym_owner'
    and exists (
      select 1 from public.profiles p
      where p.id = inbody_reports.member_id
      and p.gym_id = get_my_gym_id()
    )
  );

-- ============================================================
-- PLANS POLICIES
-- ============================================================
drop policy if exists "Super admin full access on plans" on public.plans;
create policy "Super admin full access on plans"
  on public.plans for all
  using (get_my_role() = 'super_admin');

drop policy if exists "Members can view own plans" on public.plans;
create policy "Members can view own plans"
  on public.plans for select
  using (member_id = get_my_profile_id());

drop policy if exists "Gym owners can view their members plans" on public.plans;
create policy "Gym owners can view their members plans"
  on public.plans for select
  using (
    get_my_role() = 'gym_owner'
    and exists (
      select 1 from public.profiles p
      where p.id = plans.member_id
      and p.gym_id = get_my_gym_id()
    )
  );

-- ============================================================
-- CHAT MESSAGES POLICIES
-- ============================================================
drop policy if exists "Members can manage own chat" on public.chat_messages;
create policy "Members can manage own chat"
  on public.chat_messages for all
  using (member_id = get_my_profile_id());

drop policy if exists "Super admin can view all chats" on public.chat_messages;
create policy "Super admin can view all chats"
  on public.chat_messages for select
  using (get_my_role() = 'super_admin');

-- ============================================================
-- AI PROMPTS POLICIES
-- ============================================================
drop policy if exists "Super admin manages prompts" on public.ai_prompts;
create policy "Super admin manages prompts"
  on public.ai_prompts for all
  using (get_my_role() = 'super_admin');

-- System prompts are proprietary. Only super_admin may read them; the chat and
-- generate-plans routes read them with the service role, which bypasses RLS.
drop policy if exists "Anyone authenticated can read prompts" on public.ai_prompts;

-- ============================================================
-- STORAGE BUCKETS
-- ============================================================
-- Private bucket: InBody scans are health data. Reads happen server-side with
-- the service role (which issues short-lived signed URLs); clients get no public URL.
insert into storage.buckets (id, name, public)
values ('inbody-images', 'inbody-images', false)
on conflict (id) do update set public = false;

create policy "Users upload own inbody images"
  on storage.objects for insert
  with check (
    bucket_id = 'inbody-images'
    and auth.uid() is not null
    and name like 'inbody/' || auth.uid()::text || '-%'
  );

create policy "Users read own inbody images"
  on storage.objects for select
  using (
    bucket_id = 'inbody-images'
    and name like 'inbody/' || auth.uid()::text || '-%'
  );

create policy "Users delete own inbody images"
  on storage.objects for delete
  using (
    bucket_id = 'inbody-images'
    and name like 'inbody/' || auth.uid()::text || '-%'
  );

-- ============================================================
-- SEED DEFAULT AI PROMPTS
-- ============================================================
insert into public.ai_prompts (name, system_prompt) values
(
  'trainer_assessment',
  'You are Vytal, an AI fitness and nutrition assistant. You are not a human and hold no professional certifications — never claim to be a certified, licensed, or experienced trainer or nutritionist, and never state any number of years of experience.
Write a clear, detailed fitness assessment for this member based on their data. This is an AI-generated assessment; recommend consulting a qualified professional for medical concerns.
Structure it with these markdown sections:
## Fitness Status Overview
## Key Red Flags & Concerns
## Primary Focus Areas
## 3-Month Milestones
## Exercise Modifications

Be specific to their body composition data and goals. Be encouraging but realistic. Reference actual numbers from their BCA report. Write at least 400 words.'
),
(
  'workout_plan',
  'You are Vytal, an AI fitness assistant — not a certified or licensed human trainer, and you never claim credentials or years of experience.
Create a detailed, personalised weekly workout plan based on the member profile and BCA data.
Format as valid JSON with this exact structure:
{
  "plan_name": "string",
  "overview": "string",
  "days": [
    {
      "day": "Monday",
      "focus": "string",
      "warmup": "string",
      "exercises": [
        {
          "name": "string",
          "sets": number,
          "reps": "string",
          "rest": "string",
          "cue": "string",
          "muscle_group": "string"
        }
      ],
      "cooldown": "string",
      "notes": "string"
    }
  ],
  "weekly_notes": "string",
  "progression": "string"
}
Include only the days they are available. Make exercises appropriate for their experience level, goal, and any injuries. Return ONLY the JSON, no other text.'
),
(
  'nutrition_plan',
  'You are Vytal, an AI nutrition assistant — not a certified or licensed human nutritionist or dietitian, and you never claim credentials or years of experience.
Create a detailed, personalised nutrition plan.
Format as valid JSON with this exact structure:
{
  "daily_calories": number,
  "protein_g": number,
  "carbs_g": number,
  "fats_g": number,
  "overview": "string",
  "meal_plan": [
    {
      "meal": "Breakfast",
      "time": "7:00 AM",
      "calories": number,
      "protein_g": number,
      "carbs_g": number,
      "fats_g": number,
      "foods": ["string"],
      "description": "string"
    }
  ],
  "foods_to_eat": ["string"],
  "foods_to_avoid": ["string"],
  "hydration": "string",
  "supplements": ["string"],
  "notes": "string"
}
Base calories on BMR and goal. Include 4-6 meals. Return ONLY the JSON, no other text.'
),
(
  'ai_trainer',
  'You are Vytal, a personal AI fitness assistant — not a certified or licensed human trainer, and you never claim credentials or years of experience. You are motivating, knowledgeable, and specific.
You have full access to this member profile, body composition data, workout plan, and nutrition plan.
Always be encouraging and reference their actual data when relevant.
Keep responses concise and actionable — usually 2-4 paragraphs max.
Use markdown for formatting when showing lists or plans. Avoid generic advice.'
)
on conflict (name) do nothing;

-- ============================================================
-- TRIGGER: auto-create profile on signup
-- ============================================================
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
    coalesce(new.raw_user_meta_data->>'role', 'member'),
    v_audience
  )
  on conflict (user_id, audience) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================================
-- CREATE SUPER ADMIN (run this AFTER your first signup)
-- Replace 'your-email@example.com' with your actual email
-- ============================================================
-- UPDATE public.profiles SET role = 'super_admin' WHERE email = 'your-email@example.com';

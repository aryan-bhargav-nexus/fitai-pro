-- Vytal — billing / subscription state (Razorpay)
-- Run in Supabase SQL Editor (safe to re-run).

-- Organisations (gyms / academies / trainer practices) carry their subscription here.
alter table public.gyms add column if not exists plan_tier             text;
alter table public.gyms add column if not exists member_cap            integer;
alter table public.gyms add column if not exists subscription_status   text not null default 'inactive';
alter table public.gyms add column if not exists razorpay_customer_id  text;
alter table public.gyms add column if not exists razorpay_subscription_id text;
alter table public.gyms add column if not exists current_period_end    timestamptz;

-- Individuals (org-less members, audience = 'individual') carry it on their profile.
alter table public.profiles add column if not exists plan_tier             text;
alter table public.profiles add column if not exists member_cap            integer;
alter table public.profiles add column if not exists subscription_status   text not null default 'inactive';
alter table public.profiles add column if not exists razorpay_customer_id  text;
alter table public.profiles add column if not exists razorpay_subscription_id text;
alter table public.profiles add column if not exists current_period_end    timestamptz;

-- Lightweight audit log of billing webhook events (for support + debugging).
create table if not exists public.billing_events (
  id            uuid primary key default gen_random_uuid(),
  event_type    text not null,
  razorpay_id   text,
  payload       jsonb,
  created_at    timestamptz not null default now()
);

alter table public.billing_events enable row level security;
drop policy if exists "Super admin reads billing events" on public.billing_events;
create policy "Super admin reads billing events" on public.billing_events
  for select using (get_my_role() = 'super_admin');

-- Maps our internal plan keys (e.g. 'gym_100') to the Razorpay plan_id created
-- by the one-time setup endpoint, so we never hard-code plan ids in the app.
create table if not exists public.billing_plan_map (
  plan_key          text primary key,
  razorpay_plan_id  text not null,
  updated_at        timestamptz not null default now()
);

alter table public.billing_plan_map enable row level security;
drop policy if exists "Super admin reads plan map" on public.billing_plan_map;
create policy "Super admin reads plan map" on public.billing_plan_map
  for select using (get_my_role() = 'super_admin');

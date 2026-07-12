-- Vytal Phase 2.5B: Privacy, Data Rights & Governance Foundation
-- Run in Supabase SQL Editor AFTER supabase/phase6-weekly-checkins.sql.
-- Additive only — no columns or tables from Phase 1/2 are dropped or
-- renamed; no historical policy acceptances or data requests are
-- fabricated. Idempotent: safe to re-run.

-- ============================================================
-- 1. policy_acceptances — evidentiary record of who accepted which
--    policy, at what version, when, and via what flow. This is the
--    single highest-value addition from the Phase 2.5A audit: a
--    consent checkbox has existed at signup since before this
--    migration, but nothing recorded that it was ever checked.
-- ============================================================

create table if not exists public.policy_acceptances (
  id              uuid primary key default gen_random_uuid(),
  member_id       uuid not null references public.profiles(id) on delete cascade,
  policy_type     text not null check (policy_type in ('privacy', 'terms')),
  policy_version  text not null,
  accepted_at     timestamptz not null default now(),
  -- self_signup: individual signup checkbox. organisation_signup: gym/academy/
  -- trainer owner signup checkbox. first_login: the gate this migration adds
  -- for staff-provisioned accounts and pre-existing users with no record on
  -- file. policy_update: reserved for a future re-consent flow (Part 11 —
  -- detection only, no campaign system built in this phase).
  source          text not null check (source in ('self_signup', 'organisation_signup', 'first_login', 'policy_update')),
  created_at      timestamptz not null default now(),

  -- Idempotency: a retried acceptance call for the same member+type+version
  -- is a no-op, not a duplicate row. Accepting a NEW version is a new row —
  -- history is preserved, never overwritten.
  unique (member_id, policy_type, policy_version)
);

create index if not exists idx_policy_acceptances_member
  on public.policy_acceptances (member_id, policy_type, accepted_at desc);

alter table public.policy_acceptances enable row level security;

drop policy if exists "Members can view own policy acceptances" on public.policy_acceptances;
create policy "Members can view own policy acceptances"
  on public.policy_acceptances for select
  using (member_id = get_my_profile_id());

drop policy if exists "Super admin full access on policy_acceptances" on public.policy_acceptances;
create policy "Super admin full access on policy_acceptances"
  on public.policy_acceptances for all
  using (get_my_role() = 'super_admin');

-- Deliberately no gym-staff read policy: a member's policy-acceptance
-- history is not operationally needed by gym staff and is more sensitive
-- than most operational data (it's evidence in a compliance context).
-- Deliberately no client insert/update/delete policy: acceptance is only
-- ever recorded server-side (signup routes, /api/accept-policies), so the
-- accepted_at timestamp and policy_version can never be client-forged.

-- ============================================================
-- 2. member_data_requests — lightweight intake for access/correction/
--    deletion/withdrawal requests. NOT a ticketing system: just enough
--    structure to record what was asked, by whom, and its resolution.
-- ============================================================

create table if not exists public.member_data_requests (
  id               uuid primary key default gen_random_uuid(),
  member_id        uuid not null references public.profiles(id) on delete cascade,
  gym_id           uuid references public.gyms(id) on delete set null,
  request_type     text not null check (request_type in ('access_export', 'correction', 'deletion', 'consent_withdrawal')),
  status           text not null default 'pending' check (status in ('pending', 'in_progress', 'completed', 'rejected')),
  member_note      text check (char_length(member_note) <= 1000),
  resolution_note  text check (char_length(resolution_note) <= 1000),
  resolved_by      uuid references public.profiles(id) on delete set null,
  submitted_at     timestamptz not null default now(),
  resolved_at      timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- Prevents spamming duplicate open requests of the same type — the DB is
-- the final guarantee, matching every other idempotency mechanism in this
-- codebase (attendance, plans, member_events).
create unique index if not exists member_data_requests_one_open_per_type
  on public.member_data_requests (member_id, request_type) where status in ('pending', 'in_progress');

create index if not exists idx_member_data_requests_member
  on public.member_data_requests (member_id, submitted_at desc);
create index if not exists idx_member_data_requests_status
  on public.member_data_requests (status, submitted_at desc);

drop trigger if exists trg_member_data_requests_updated_at on public.member_data_requests;
create trigger trg_member_data_requests_updated_at
  before update on public.member_data_requests
  for each row execute function public.set_updated_at();

alter table public.member_data_requests enable row level security;

drop policy if exists "Members can view own data requests" on public.member_data_requests;
create policy "Members can view own data requests"
  on public.member_data_requests for select
  using (member_id = get_my_profile_id());

drop policy if exists "Members can create own data requests" on public.member_data_requests;
create policy "Members can create own data requests"
  on public.member_data_requests for insert
  with check (member_id = get_my_profile_id() and status = 'pending');

drop policy if exists "Super admin full access on member_data_requests" on public.member_data_requests;
create policy "Super admin full access on member_data_requests"
  on public.member_data_requests for all
  using (get_my_role() = 'super_admin');

-- Members can INSERT their own pending request (self-service submission,
-- per Part 15) but have no update/delete policy at all — status,
-- resolution_note and resolved_by can only ever be changed by super_admin,
-- directly from the browser using the existing admin-panel pattern (the
-- same "direct client write gated by RLS" convention the error_logs
-- Resolve button already uses) — no new API route required for resolution.

-- ============================================================
-- 3. billing_events / error_logs scoping — Phase 2.5A found both tables
--    are unscoped to any member, so a member's historical rows in either
--    survive their account deletion with no way to find or remove them.
--    Additive nullable columns only; NOT backfilled for existing rows
--    (no safe way to infer identity from historical payloads without
--    guessing, which Part 24 explicitly forbids).
-- ============================================================

alter table public.billing_events
  add column if not exists member_id uuid references public.profiles(id) on delete set null,
  add column if not exists gym_id    uuid references public.gyms(id) on delete set null;

create index if not exists idx_billing_events_member on public.billing_events (member_id);
create index if not exists idx_billing_events_gym on public.billing_events (gym_id);

alter table public.error_logs
  add column if not exists member_id uuid references public.profiles(id) on delete set null;

create index if not exists idx_error_logs_member on public.error_logs (member_id);

-- Both FKs use ON DELETE SET NULL, not CASCADE: deleting a member should
-- not delete billing/error audit rows outright (Part 26 — "do not blindly
-- delete billing records that may need to be retained for financial/legal
-- reasons"), only sever the identifying link. Whether that's sufficient or
-- these rows need actual anonymization/redaction on deletion remains a
-- founder/legal decision — flagged, not resolved, here.

-- Vytal Phase 3: Deterministic Pattern Detection + Member Signals
-- Run in Supabase SQL Editor AFTER supabase/phase7-privacy-governance.sql.
-- Additive only — no columns or tables from prior phases are dropped or
-- renamed; no historical signals are fabricated. Idempotent: safe to re-run.

-- ============================================================
-- 1. member_signals — one row per logical signal INSTANCE per member.
--    A resolved signal is never reopened; if the same condition recurs
--    later, a new row is created and the old one stays as history.
-- ============================================================

create table if not exists public.member_signals (
  id                  uuid primary key default gen_random_uuid(),
  gym_id              uuid references public.gyms(id) on delete set null,
  member_id           uuid not null references public.profiles(id) on delete cascade,

  signal_type         text not null, -- validated against lib/signals/registry.ts, not a DB CHECK — same reasoning as member_events.event_type: new signal types must not require a migration
  signal_version       integer not null default 1,

  severity            text not null check (severity in ('info', 'low', 'medium', 'high')),
  status               text not null default 'active' check (status in ('active', 'resolved')),
  -- Deterministic, evidence-strength-derived (2-of-3 -> 0.70, 3-consecutive
  -- -> 0.90) — never AI-assigned. Nullable for a future signal type that
  -- has no meaningful confidence measure.
  confidence           numeric(3,2) check (confidence is null or confidence between 0 and 1),

  first_detected_at   timestamptz not null default now(),
  last_detected_at    timestamptz not null default now(),
  resolved_at          timestamptz,
  detection_count      integer not null default 1,

  metadata             jsonb, -- small classification metadata only (e.g. {"poor_count": 2, "window": 3}) — never raw check-in/BCA content

  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

-- The core guarantee: at most one ACTIVE signal of a given type per member.
-- This is the database-level final protection, not just application logic.
create unique index if not exists member_signals_one_active_per_type
  on public.member_signals (member_id, signal_type) where status = 'active';

create index if not exists idx_member_signals_gym_status
  on public.member_signals (gym_id, status, severity);
create index if not exists idx_member_signals_member_status
  on public.member_signals (member_id, status);

drop trigger if exists trg_member_signals_updated_at on public.member_signals;
create trigger trg_member_signals_updated_at
  before update on public.member_signals
  for each row execute function public.set_updated_at();

alter table public.member_signals enable row level security;

-- Deliberately NO member-read policy: Phase 3's own stated preference is
-- that signals are staff/trainer-facing intelligence, not yet member-facing
-- — a future product decision, not an oversight. Members still see their
-- own signals via the data export (service-role, bypasses RLS by design —
-- see Part 30), which answers "what do you hold about me" independently of
-- what the live UI surfaces.
drop policy if exists "Gym staff can view their gym signals" on public.member_signals;
create policy "Gym staff can view their gym signals"
  on public.member_signals for select
  using (get_my_role() in ('gym_owner', 'trainer') and gym_id = get_my_gym_id());

drop policy if exists "Super admin full access on member_signals" on public.member_signals;
create policy "Super admin full access on member_signals"
  on public.member_signals for all
  using (get_my_role() = 'super_admin');

-- No client insert/update/delete policy at all: signals are only ever
-- written by the service role via lib/services/signals.ts.

-- ============================================================
-- 2. member_signal_evidence — minimal, replaced (not accumulated) on each
--    re-evaluation of an active signal, so this table never grows
--    unbounded across dozens of re-confirmations of the same condition.
-- ============================================================

create table if not exists public.member_signal_evidence (
  id             uuid primary key default gen_random_uuid(),
  signal_id      uuid not null references public.member_signals(id) on delete cascade,
  gym_id         uuid references public.gyms(id) on delete set null,
  member_id      uuid not null references public.profiles(id) on delete cascade,

  source_type    text not null check (source_type in ('weekly_checkin', 'attendance_window', 'inbody_report')),
  source_id      uuid, -- e.g. the weekly_checkins.id this observation came from; null for window-based evidence (attendance counts) that isn't one row
  evidence_type  text not null, -- e.g. 'poor_recovery_score', 'attendance_count', 'days_since_bca'
  observed_at    timestamptz not null,
  evidence_data  jsonb, -- small structured values only (e.g. {"recovery_score": 25}) — never a full check-in row, BCA report, or note text

  created_at     timestamptz not null default now()
);

create index if not exists idx_signal_evidence_signal on public.member_signal_evidence (signal_id);
create index if not exists idx_signal_evidence_member on public.member_signal_evidence (member_id);

alter table public.member_signal_evidence enable row level security;

drop policy if exists "Gym staff can view their gym signal evidence" on public.member_signal_evidence;
create policy "Gym staff can view their gym signal evidence"
  on public.member_signal_evidence for select
  using (get_my_role() in ('gym_owner', 'trainer') and gym_id = get_my_gym_id());

drop policy if exists "Super admin full access on member_signal_evidence" on public.member_signal_evidence;
create policy "Super admin full access on member_signal_evidence"
  on public.member_signal_evidence for all
  using (get_my_role() = 'super_admin');

-- No client write policy — service role only, same as member_signals.

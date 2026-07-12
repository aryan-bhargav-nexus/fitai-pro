-- Vytal Phase 5A: Member Memory Foundation
-- Run in Supabase SQL Editor AFTER supabase/phase9-trainer-intelligence.sql.
-- Additive only. Idempotent: safe to re-run.
--
-- Vytal Memory answers "what durable knowledge has Vytal learned about this
-- member over time" — distinct from member_state ("what is true now"),
-- member_signals ("does this member need attention right now"), and
-- member_events (immutable facts). See docs/architecture/memory.md.
--
-- Every row in member_memories exists ONLY because member_memory_evidence
-- justifies it — no evidence, no persistent memory (docs/privacy/
-- memory-contract.md rule 1).

-- ============================================================
-- 1. member_memories — one row per (member, memory_type, memory_key)
--    CURRENT fact/pattern. Superseded/retired rows are preserved as history,
--    never deleted (memory-contract rule 13: rebuildable/traceable, not an
--    opaque AI output).
-- ============================================================

create table if not exists public.member_memories (
  id                    uuid primary key default gen_random_uuid(),
  gym_id                uuid references public.gyms(id) on delete set null,
  member_id             uuid not null references public.profiles(id) on delete cascade,

  -- Validated against lib/memory/registry.ts, not a DB CHECK — same
  -- reasoning as member_events.event_type/member_signals.signal_type: a new
  -- memory key must not require a migration.
  memory_type           text not null,
  memory_key            text not null,

  memory_value          text not null,       -- short human-readable value/label
  normalized_value      text not null,       -- deterministic comparison form (lib/memory/normalize.ts)

  status                text not null default 'active' check (status in ('active', 'weakened', 'superseded', 'retired')),
  -- Deterministic 0-100 internal score; lib/memory/config.ts exposes
  -- LOW/MEDIUM/HIGH bands over it. Never AI-assigned.
  confidence_score      smallint not null check (confidence_score between 0 and 100),

  reinforcement_count   integer not null default 1,
  contradiction_count   integer not null default 0,

  first_observed_at     timestamptz not null default now(),
  last_observed_at      timestamptz not null default now(),

  superseded_at         timestamptz,
  superseded_by         uuid references public.member_memories(id) on delete set null,

  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

-- The core guarantee: at most one CURRENT (active or weakened) memory per
-- (member, type, key) — superseded/retired rows fall outside this index and
-- are preserved as history, mirroring member_signals_one_active_per_type.
create unique index if not exists member_memories_one_current_per_key
  on public.member_memories (member_id, memory_type, memory_key)
  where status in ('active', 'weakened');

create index if not exists idx_member_memories_gym_status
  on public.member_memories (gym_id, status);
create index if not exists idx_member_memories_member_status
  on public.member_memories (member_id, status);

drop trigger if exists trg_member_memories_updated_at on public.member_memories;
create trigger trg_member_memories_updated_at
  before update on public.member_memories
  for each row execute function public.set_updated_at();

alter table public.member_memories enable row level security;

-- Same tenant/role shape as member_signals. No member-read policy yet —
-- Phase 5A deliberately keeps memory internal (no consuming UI exists);
-- member visibility (memory-contract rule 8) is satisfied via data export
-- (service-role, bypasses RLS — see lib/services/dataExport.ts), the same
-- pattern already used for signals in Phase 3.
drop policy if exists "Gym staff can view their gym memories" on public.member_memories;
create policy "Gym staff can view their gym memories"
  on public.member_memories for select
  using (get_my_role() in ('gym_owner', 'trainer') and gym_id = get_my_gym_id());

drop policy if exists "Super admin full access on member_memories" on public.member_memories;
create policy "Super admin full access on member_memories"
  on public.member_memories for all
  using (get_my_role() = 'super_admin');

-- No client insert/update/delete policy at all: memories are only ever
-- written by the service role via lib/services/memberMemory.ts.

-- ============================================================
-- 2. member_memory_evidence — the provenance every memory row requires.
--    Deduplicated per (memory, source, evidence_type): reprocessing the same
--    authoritative source (e.g. the same active signal instance) never
--    accumulates duplicate evidence or inflates confidence.
-- ============================================================

create table if not exists public.member_memory_evidence (
  id             uuid primary key default gen_random_uuid(),
  memory_id      uuid not null references public.member_memories(id) on delete cascade,
  gym_id         uuid references public.gyms(id) on delete set null,
  member_id      uuid not null references public.profiles(id) on delete cascade,

  source_type    text not null check (source_type in ('profile', 'member_signal')),
  -- Non-null and stable so the uniqueness index below actually enforces
  -- dedup (Postgres unique indexes never treat NULLs as equal): the
  -- member_signals.id for signal-sourced evidence, the profiles.id itself
  -- for profile-sourced evidence.
  source_id      uuid not null,
  evidence_type  text not null,               -- e.g. 'active_signal', 'profile_field_value'
  observed_value text,                        -- small snapshot only (e.g. severity, or the field value) — never a full row
  observed_at    timestamptz not null,

  created_at     timestamptz not null default now()
);

create unique index if not exists member_memory_evidence_unique_source
  on public.member_memory_evidence (memory_id, source_type, source_id, evidence_type);

create index if not exists idx_memory_evidence_memory on public.member_memory_evidence (memory_id);
create index if not exists idx_memory_evidence_member on public.member_memory_evidence (member_id);

alter table public.member_memory_evidence enable row level security;

drop policy if exists "Gym staff can view their gym memory evidence" on public.member_memory_evidence;
create policy "Gym staff can view their gym memory evidence"
  on public.member_memory_evidence for select
  using (get_my_role() in ('gym_owner', 'trainer') and gym_id = get_my_gym_id());

drop policy if exists "Super admin full access on member_memory_evidence" on public.member_memory_evidence;
create policy "Super admin full access on member_memory_evidence"
  on public.member_memory_evidence for all
  using (get_my_role() = 'super_admin');

-- No client write policy — service role only, same as member_memories.

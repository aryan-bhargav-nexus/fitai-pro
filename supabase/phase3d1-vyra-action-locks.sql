-- Vytal Phase 3D.1: VYRA Controlled-Action Atomic Idempotency
-- Run in the Supabase SQL Editor whenever convenient after phase10-member-memory.sql
-- (no dependency on any specific prior phase's columns — only on public.profiles
-- and get_my_role() existing, both already present since schema.sql/security-hardening.sql).
-- Additive only. Idempotent: safe to re-run.
--
-- Closes the residual race in lib/vyra/actions/executor.ts's idempotency check:
-- before this phase, "has this actionId already been applied?" was answered by
-- a SELECT against member_events.idempotency_key BEFORE the mutation ran, and
-- the member_events row was only INSERTed AFTER the mutation succeeded. Two
-- genuinely simultaneous confirms of the same actionId could both pass that
-- SELECT before either had written (disclosed in that file's own comment as
-- the Phase 3D "Part 33" deferred item). This table turns the check into an
-- atomic claim: the INSERT below is the concurrency boundary Postgres itself
-- enforces via the primary key, not a SELECT-then-act in application code.
--
-- This table intentionally holds NOTHING but the claim itself — no plan
-- contents, no action payload, no outcome. member_events's plan.edited row
-- (with its action_id field, Phase 3D) remains the one durable audit record
-- of what actually happened; this table only ever answers "has this actionId
-- been claimed, and by whom."

-- ============================================================
-- 1. vyra_action_locks
-- ============================================================

create table if not exists public.vyra_action_locks (
  action_id   uuid primary key,
  member_id   uuid not null references public.profiles(id) on delete cascade,
  reserved_at timestamptz not null default now()
);

-- Every member_id-scoped table in this codebase FKs to profiles(id) with
-- on delete cascade (member_events, member_state, member_memories, plans,
-- plan_versions, ...) — followed here for the same reason: a deleted
-- profile's in-flight/completed action claims are meaningless and should
-- not dangle. No other FK is warranted: action_id is a server-generated,
-- opaque, single-use claim key (lib/vyra/actions/executor.ts), never a
-- foreign reference to another table's row.

create index if not exists idx_vyra_action_locks_member
  on public.vyra_action_locks (member_id);

-- ============================================================
-- 2. Row Level Security
-- ============================================================

alter table public.vyra_action_locks enable row level security;

-- Deliberately stricter than member_events/member_state: those grant members
-- and gym staff SELECT on data that is genuinely theirs to see. This table
-- is a purely internal concurrency-control artifact for the service-role
-- controlled-action executor — there is no legitimate reason for a member,
-- gym owner, or trainer to ever read or write it, so it gets no policy for
-- any of those roles at all (RLS default-deny with zero matching policies).
-- The service role bypasses RLS entirely, as it does everywhere else in this
-- codebase, and remains the only writer. A super_admin policy is kept purely
-- for ops/debugging visibility, mirroring the "Super admin full access"
-- convention used throughout (plan-versioning.sql, phase5-events-state.sql).
drop policy if exists "Super admin full access on vyra_action_locks" on public.vyra_action_locks;
create policy "Super admin full access on vyra_action_locks"
  on public.vyra_action_locks for all
  using (get_my_role() = 'super_admin');

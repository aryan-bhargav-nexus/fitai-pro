-- Vytal Phase 4: Trainer Intelligence Feed — workflow layer
-- Run in Supabase SQL Editor AFTER supabase/phase8-member-signals.sql.
-- Additive only. Idempotent: safe to re-run.

-- ============================================================
-- trainer_signal_actions — human workflow state on top of a Phase 3
-- signal. Detection lifecycle (member_signals.status: active/resolved)
-- and human workflow lifecycle (unreviewed/acknowledged/actioned/
-- dismissed) are deliberately separate concepts in separate tables.
--
-- A row exists ONLY once a trainer has acted on a signal — the absence
-- of a row IS the "unreviewed" state. This keeps the table free of a
-- write for every signal on every feed read, and "one current row per
-- signal" is enforced by a plain unique constraint (not partial: unlike
-- member_signals, there's no "active vs resolved" split here — a signal
-- only ever has at most one workflow row, full stop).
-- ============================================================

create table if not exists public.trainer_signal_actions (
  id              uuid primary key default gen_random_uuid(),
  gym_id          uuid references public.gyms(id) on delete set null,
  signal_id       uuid not null references public.member_signals(id) on delete cascade,
  member_id       uuid not null references public.profiles(id) on delete cascade,

  status          text not null check (status in ('unreviewed', 'acknowledged', 'actioned', 'dismissed')),
  -- The member_signals.severity value at the moment a human last acted.
  -- Purely a bookkeeping value for detecting a later MATERIAL escalation
  -- (lib/services/trainerIntelligence.ts compares this against the
  -- signal's current severity to decide whether to reset status back to
  -- 'unreviewed') — never shown to trainers directly.
  severity_at_action text check (severity_at_action in ('info', 'low', 'medium', 'high')),

  acted_by        uuid references public.profiles(id) on delete set null,
  acted_at        timestamptz,
  -- Trainer's own concise note. Free text, but application-layer capped
  -- (see app/api/intelligence/actions/route.ts) — not a DB length CHECK,
  -- matching this repo's existing text-field convention.
  note            text,

  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create unique index if not exists trainer_signal_actions_one_per_signal
  on public.trainer_signal_actions (signal_id);

create index if not exists idx_trainer_signal_actions_gym_status
  on public.trainer_signal_actions (gym_id, status);
create index if not exists idx_trainer_signal_actions_member
  on public.trainer_signal_actions (member_id);

drop trigger if exists trg_trainer_signal_actions_updated_at on public.trainer_signal_actions;
create trigger trg_trainer_signal_actions_updated_at
  before update on public.trainer_signal_actions
  for each row execute function public.set_updated_at();

alter table public.trainer_signal_actions enable row level security;

-- Same tenant/role shape as member_signals: gym staff read their own
-- gym's workflow rows, super-admin reads all. No member-read policy —
-- this is staff workflow state, not member-facing.
drop policy if exists "Gym staff can view their gym signal actions" on public.trainer_signal_actions;
create policy "Gym staff can view their gym signal actions"
  on public.trainer_signal_actions for select
  using (get_my_role() in ('gym_owner', 'trainer') and gym_id = get_my_gym_id());

drop policy if exists "Super admin full access on trainer_signal_actions" on public.trainer_signal_actions;
create policy "Super admin full access on trainer_signal_actions"
  on public.trainer_signal_actions for all
  using (get_my_role() = 'super_admin');

-- No client insert/update/delete policy: workflow rows are only ever
-- written by the service role via lib/services/trainerIntelligence.ts,
-- after the API route has verified the signal belongs to the caller's
-- own gym — the same "server resolves identity, RLS is the backstop"
-- pattern used by every write path since Phase 1.

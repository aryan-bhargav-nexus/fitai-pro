-- Vytal Individual — waitlist launch-announcement infrastructure.
-- NOT auto-applied — run by hand. Safe to re-run.
--
-- Two additive columns on the existing individual_waitlist table (Phase 6.5
-- Part 14): idempotent delivery tracking, and a suppression flag distinct
-- from the existing `status` column (a 'declined' waitlist entry is already
-- excluded from the launch send by the application logic — this column is
-- for a future explicit unsubscribe action, kept separate so the two
-- concepts never get conflated).
alter table public.individual_waitlist
  add column if not exists launch_email_sent_at timestamptz,
  add column if not exists unsubscribed_at       timestamptz;

comment on column public.individual_waitlist.launch_email_sent_at is 'Vytal Individual — when the one-time launch announcement was sent to this address. Set only by /api/admin/waitlist-launch in send mode, immediately after a successful send, so a retried/resumed send run is idempotent.';
comment on column public.individual_waitlist.unsubscribed_at is 'Vytal Individual — set if/when this address explicitly opts out of future announcement email. Checked by the launch send alongside status != ''declined''.';

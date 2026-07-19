-- Vytal Individual — Phase 3: session-duration preference (Training
-- Intelligence Rule 10, Part 2). Purely additive/nullable, same pattern as
-- supabase/individual-baseline.sql — no RLS change needed.
alter table public.profiles
  add column if not exists session_duration_minutes integer check (session_duration_minutes is null or (session_duration_minutes >= 15 and session_duration_minutes <= 180));

comment on column public.profiles.session_duration_minutes is 'Vytal Individual: how long a single training session should realistically run, in minutes. Training Intelligence must fit generated sessions within this budget, prioritizing high-value exercises when it is limited.';

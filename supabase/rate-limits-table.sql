-- Rate-limiting backing table — extracted standalone from
-- supabase/security-hardening.sql section 4 (that file also touches
-- profiles/gyms triggers and storage policies, which are out of scope
-- here). This table does not currently exist in the project database,
-- which means lib/rate-limit.ts's checkRateLimit() is failing open
-- (silently allowing unlimited requests) on every route that calls it
-- site-wide — book-demo, waitlist, signup-individual, founding-partner,
-- and individual-waitlist alike. Run this to make per-IP throttling on
-- those public endpoints actually take effect. Safe to re-run.

create table if not exists public.rate_limits (
  id         bigserial primary key,
  bucket     text not null,
  created_at timestamptz not null default now()
);
create index if not exists rate_limits_bucket_idx on public.rate_limits(bucket, created_at);
alter table public.rate_limits enable row level security;
-- No RLS policies => only the service role (backend) can read/write it.

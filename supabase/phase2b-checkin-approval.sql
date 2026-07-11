-- Vytal: switch check-in from QR to "member requests -> staff approves".
-- Run AFTER phase2-attendance.sql. Idempotent and safe to re-run.

-- 1. Approval workflow columns on attendance_logs -----------------------------
-- Existing rows default to 'approved' so past check-ins keep counting.
alter table public.attendance_logs
  add column if not exists status text not null default 'approved',
  add column if not exists approved_by uuid references public.profiles(id) on delete set null,
  add column if not exists reviewed_at timestamptz;

-- Belt-and-suspenders: ensure the dedup date column exists (from fixed phase2).
alter table public.attendance_logs
  add column if not exists check_in_date date not null default ((now() at time zone 'utc')::date);

-- Constrain status values.
alter table public.attendance_logs drop constraint if exists attendance_logs_status_check;
alter table public.attendance_logs add constraint attendance_logs_status_check
  check (status in ('pending', 'approved', 'rejected'));

-- Allow the new 'request' method alongside the old ones.
alter table public.attendance_logs drop constraint if exists attendance_logs_method_check;
alter table public.attendance_logs add constraint attendance_logs_method_check
  check (method in ('qr', 'manual', 'request'));

-- 2. Dedup only APPROVED check-ins (a member may re-request after a rejection).
-- Partial index on plain columns -> no function in the index expression.
drop index if exists idx_attendance_daily_dedup;
create unique index if not exists idx_attendance_daily_dedup
  on public.attendance_logs(member_id, check_in_date)
  where status = 'approved';

-- Fast lookup of a gym's pending requests.
create index if not exists idx_attendance_pending
  on public.attendance_logs(gym_id, status, check_in_at desc);

-- 3. RLS: staff may approve/reject their own gym's requests -------------------
drop policy if exists "Gym staff can review attendance" on public.attendance_logs;
create policy "Gym staff can review attendance"
  on public.attendance_logs for update
  using (get_my_role() in ('gym_owner', 'trainer') and gym_id = get_my_gym_id())
  with check (get_my_role() in ('gym_owner', 'trainer') and gym_id = get_my_gym_id());

-- 4. Retire the QR system -----------------------------------------------------
drop table if exists public.qr_tokens cascade;

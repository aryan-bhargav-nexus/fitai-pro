# Vytal Migrations — Phases 2–4 (one-page summary)

Run order in the Supabase SQL editor: **phase2 → phase3 → phase4** (after `plan-versioning.sql`).
All three add tables with Row Level Security so members see only their own data, gym staff (owner/trainer) see only their gym's, and super admins see everything.

## Phase 2 — Attendance & Vytal Score (`phase2-attendance.sql`)
- **`attendance_logs`** — one row per gym check-in (member, gym, time, method `qr`/`manual`). A stored `check_in_date` column + a unique index on `(member_id, check_in_date)` enforce **one check-in per member per day**.
- **`qr_tokens`** — short-lived, rotating QR codes a gym displays; members scan to check in.
- **`vytal_score_cache`** — each member's overall "Vytal Score" and its parts (attendance, progress, nutrition, workout, check-in), cached and recomputed on activity.

## Phase 3 — Gamification (`phase3-gamification.sql`)
- **`streaks`** — current & longest daily check-in streak per member.
- **`badges`** — catalog of achievements (seeded: first check-in, 3/7/30-day streaks, first scan, plan received, 10/50/100 check-ins, InBody improved).
- **`member_badges`** — which badges each member has earned.
- **`gym_challenges`** + **`challenge_members`** — gym-run challenges (target check-ins / streak / InBody score over a date range) and each member's progress on a leaderboard.

## Phase 4 — Memory & AI Adaptation (`phase4-memory.sql`)
- **`vytal_memory_snapshots`** — periodic text summaries of a member's history, so the AI has long-term "memory" of their journey.
- **`ai_adaptation_requests`** — AI-proposed plan changes (proposal text + JSON changes, level 1/2) that gym staff **approve/reject/apply**, with a full review + applied audit trail.

## The fix applied
The only error (`42P17: functions in index expression must be marked IMMUTABLE`) was phase 2's daily-dedup index, which called a function on `check_in_at`. Replaced it with a **stored `check_in_date` column** (filled by a default) and a plain composite unique index — no function in the index, so it runs cleanly. App code is unaffected (it never set that column and still relies on the unique-constraint for dedup).

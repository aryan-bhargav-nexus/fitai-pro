// Every Phase 3 signal threshold lives here — nowhere else. If a rule file
// has a bare number in it that isn't from this file, that's a bug.

// ---- Weekly check-in streak signals (recovery, soreness, energy, nutrition) ----
// Phase 2's normalize.ts maps the "bad" end of energy/recovery/nutrition
// (higher_better) AND soreness (lower_better) to the same score range,
// because both are linear 4-point scales — raw {1,2} -> score {0,25} for
// higher_better, raw {4,5} -> score {25,0} for lower_better. One threshold
// covers all four.
export const POOR_SCORE_THRESHOLD = 25 // score <= this counts as "poor" for that dimension

// ---- Workout difficulty (target_middle normalization — score alone can't
// distinguish "too hard" from "too easy", so these use the RAW answer,
// matching the exact thresholds Phase 2's own follow-up rules engine
// already uses for the same distinction (lib/checkins/followupRules.ts) ----
export const WORKOUT_TOO_HARD_RAW = 1
export const WORKOUT_TOO_EASY_RAW = 5

// A streak signal needs at least this many poor observations among the
// evaluation window, and at least this many total observations to exist
// at all (never trigger from a single check-in).
export const STREAK_MIN_POOR_COUNT = 2
export const STREAK_WINDOW_SIZE = 3
export const STREAK_HIGH_SEVERITY_COUNT = 3 // all of the (up to) 3 most recent must be poor for HIGH

// ---- Attendance ----
export const INACTIVE_MEDIUM_DAYS = 10
export const INACTIVE_HIGH_DAYS = 14
export const DECLINE_WINDOW_DAYS = 14
export const DECLINE_MIN_PREVIOUS_COUNT = 4
export const DECLINE_MAX_RECENT_RATIO = 0.6 // recent must be <= 60% of previous (a 40%+ drop)
export const DECLINE_MIN_ABSOLUTE_DROP = 2

// ---- Workout adherence (Session 2, Part 6) — deliberately mirrors
// attendance's decline methodology exactly (same window/ratio/absolute-drop
// shape, independently tunable numbers): a raw completed-workout-count
// comparison between two 14-day windows. No "expected workouts per week"
// figure is derived from days_available or the plan — Session 1/2 audits
// found no reliable way to know how many sessions a member actually
// intended for a given week, so fabricating an expected-vs-actual ratio
// would manufacture false precision. Comparing completed counts
// window-over-window needs no such assumption. ----
export const WORKOUT_DECLINE_WINDOW_DAYS = 14
export const WORKOUT_DECLINE_MIN_PREVIOUS_COUNT = 3
export const WORKOUT_DECLINE_MAX_RECENT_RATIO = 0.6 // recent must be <= 60% of previous (a 40%+ drop)
export const WORKOUT_DECLINE_MIN_ABSOLUTE_DROP = 2

// ---- BCA reassessment ----
export const BCA_OVERDUE_LOW_DAYS = 30
export const BCA_OVERDUE_MEDIUM_DAYS = 45

// ---- Positive consistency ----
export const CONSISTENCY_MIN_CHECKINS = 3
export const CONSISTENCY_CHECKIN_WINDOW = 4 // "at least 3 of the last 4"
export const CONSISTENCY_NUTRITION_SCORE_MIN = 75 // raw >= 4 (Easy/Very Easy)
export const CONSISTENCY_WORKOUT_RAW_ACCEPTABLE = [2, 3, 4] // Difficult, Manageable, Comfortable — not either extreme
export const CONSISTENCY_ATTENDANCE_WINDOW_DAYS = 28
export const CONSISTENCY_MIN_ATTENDANCE = 6

// ---- Confidence ----
export const CONFIDENCE_STREAK_MEDIUM = 0.70
export const CONFIDENCE_STREAK_HIGH = 0.90

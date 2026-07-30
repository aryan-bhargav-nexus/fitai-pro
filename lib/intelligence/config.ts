// Every Phase 4 prioritization/scoring value lives here — nowhere else.
// Deterministic and explainable on purpose: no fake mathematical precision,
// just a simple additive point model a founder can read in one sitting.

import type { SignalSeverity } from '@/lib/signals/types'

// ---- Priority score ----
export const SEVERITY_POINTS: Record<SignalSeverity, number> = {
  high: 40,
  medium: 20,
  low: 10,
  info: 0, // positive-consistency severity — never contributes to the attention score
}

// Extra active negative signals beyond the first add urgency, capped so a
// member with many low-severity signals can't out-rank a single HIGH.
export const MULTI_SIGNAL_BONUS_PER_EXTRA = 10
export const MULTI_SIGNAL_BONUS_MAX_EXTRAS = 3 // caps the bonus at 30

export const NEW_SIGNAL_WINDOW_HOURS = 48
export const NEW_SIGNAL_BONUS = 15

// Applied when a signal's workflow status was just reset to 'unreviewed'
// because its severity materially escalated since a trainer last acted.
export const ESCALATED_BONUS = 20

// An untouched (no workflow row / status='unreviewed') item ranks above an
// otherwise-identical item someone has already looked at.
export const UNREVIEWED_BONUS = 10
export const ALREADY_HANDLED_PENALTY = -15 // status in ('acknowledged', 'actioned')

// ---- Priority levels ----
export type PriorityLevel = 'urgent' | 'high' | 'medium' | 'low' | 'positive'

export const PRIORITY_LEVEL_THRESHOLDS: { level: Exclude<PriorityLevel, 'positive'>; minScore: number }[] = [
  { level: 'urgent', minScore: 70 },
  { level: 'high', minScore: 45 },
  { level: 'medium', minScore: 20 },
  { level: 'low', minScore: 1 },
]

// ---- Stable tie-breaker ordering for primary-reason selection (Part 9,
// step 4) — deliberately excludes consistency.positive, which is never
// selected as a primary "reason for attention". ----
export const NEGATIVE_SIGNAL_TYPE_ORDER = [
  'plan.generation_failed',
  'recovery.concern',
  'soreness.high',
  'energy.low',
  'workout.too_difficult',
  'workout.too_easy',
  'nutrition.adherence_low',
  'attendance.inactive',
  'attendance.declining',
  'bca.reassessment_overdue',
  'workout.adherence_declining',
] as const

// ---- Recommended actions (Part 10) — deterministic, operational, never
// medical, never auto-applied. ----
export const RECOMMENDED_ACTIONS: Record<string, string> = {
  'plan.generation_failed': "Regenerate this member's plan — automatic generation failed and they have no active plan.",
  'recovery.concern': 'Review recent training load and speak with the member about recovery.',
  'soreness.high': 'Check whether current training volume or exercise selection needs review.',
  'energy.low': 'Speak with the member about recent energy levels and training readiness.',
  'workout.too_difficult': 'Review exercise difficulty, volume, and progression.',
  'workout.too_easy': 'Review whether training difficulty or progression should be increased.',
  'nutrition.adherence_low': 'Discuss barriers affecting nutrition-plan adherence.',
  'attendance.inactive': 'Contact the member and check what is preventing gym attendance.',
  'attendance.declining': 'Review the recent attendance decline and speak with the member.',
  'bca.reassessment_overdue': 'Schedule a new body-composition assessment.',
  'workout.adherence_declining': 'Check in about the recent drop in completed workouts and identify any barriers.',
  'consistency.positive': "Recognize the member's consistency and reinforce their progress.",
}

export const MAX_SECONDARY_ACTIONS = 2
export const MAX_SECONDARY_SIGNALS_DISPLAY = 4

export const SEVERITY_RANK: Record<SignalSeverity, number> = { info: 0, low: 1, medium: 2, high: 3 }

export const TRAINER_NOTE_MAX_LENGTH = 500

export const DEFAULT_FEED_LIMIT = 100

// Session 3, Part 6 — a DB-level safety cap on the raw member_signals fetch
// itself (distinct from DEFAULT_FEED_LIMIT, which paginates the already-
// scored/sorted attention list). Bounds worst-case query/response size for
// a very large gym; ordered by recency so a truncated result still keeps
// the most-recently-active signals, not an arbitrary DB-order slice.
export const MAX_SIGNAL_ROWS_PER_QUERY = 2000

// Short, trainer-facing title for each signal type — distinct from the
// full evidence sentence (formatSignalEvidence) and the recommended action.
export const SIGNAL_TYPE_LABELS: Record<string, string> = {
  'plan.generation_failed': 'Plan Generation Failed',
  'recovery.concern': 'Recovery Concern',
  'soreness.high': 'High Soreness',
  'energy.low': 'Low Energy',
  'workout.too_difficult': 'Workout Too Difficult',
  'workout.too_easy': 'Workout Too Easy',
  'nutrition.adherence_low': 'Low Nutrition Adherence',
  'attendance.inactive': 'Attendance Inactive',
  'attendance.declining': 'Attendance Declining',
  'bca.reassessment_overdue': 'BCA Reassessment Overdue',
  'workout.adherence_declining': 'Workout Adherence Declining',
  'consistency.positive': 'Positive Consistency',
}

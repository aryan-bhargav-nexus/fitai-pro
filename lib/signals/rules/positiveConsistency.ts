import type { RuleResult, EvidenceItem } from '../types'
import { NOT_TRIGGERED } from '../types'
import type { CheckinRow } from './checkinStreakRule'
import {
  CONSISTENCY_MIN_CHECKINS, CONSISTENCY_CHECKIN_WINDOW, CONSISTENCY_NUTRITION_SCORE_MIN,
  CONSISTENCY_WORKOUT_RAW_ACCEPTABLE, CONSISTENCY_ATTENDANCE_WINDOW_DAYS, CONSISTENCY_MIN_ATTENDANCE,
} from '../config'

export interface PositiveConsistencyInput {
  /** Most recent completed check-ins, newest first — pass more than the window size freely. */
  recentCheckins: CheckinRow[]
  attendanceCountInWindow: number
  /** Whether any OTHER signal type currently has an active row at severity 'high'. */
  hasActiveHighNegativeSignal: boolean
}

// Requires ALL considered check-ins (not just the latest) to be strong —
// "do not create meaningless praise from one good week" applies to the
// positive direction just as much as it does to the negative ones.
export function evaluatePositiveConsistency(input: PositiveConsistencyInput): RuleResult {
  if (input.hasActiveHighNegativeSignal) return NOT_TRIGGERED

  const window = input.recentCheckins.slice(0, CONSISTENCY_CHECKIN_WINDOW)
  if (window.length < CONSISTENCY_MIN_CHECKINS) return NOT_TRIGGERED

  const nutritionOk = window.every(c => typeof c.nutrition_adherence_score === 'number' && c.nutrition_adherence_score >= CONSISTENCY_NUTRITION_SCORE_MIN)
  const workoutOk = window.every(c => CONSISTENCY_WORKOUT_RAW_ACCEPTABLE.includes(c.workout_difficulty_raw as number))
  const attendanceOk = input.attendanceCountInWindow >= CONSISTENCY_MIN_ATTENDANCE

  if (!nutritionOk || !workoutOk || !attendanceOk) return NOT_TRIGGERED

  const evidence: EvidenceItem[] = [
    ...window.map((c): EvidenceItem => ({
      sourceType: 'weekly_checkin',
      sourceId: c.id,
      evidenceType: 'strong_checkin',
      observedAt: c.completed_at,
      evidenceData: { nutrition_adherence_score: c.nutrition_adherence_score, workout_difficulty_raw: c.workout_difficulty_raw },
    })),
    {
      sourceType: 'attendance_window',
      sourceId: null,
      evidenceType: 'attendance_count',
      observedAt: new Date().toISOString(),
      evidenceData: { attendanceCountInWindow: input.attendanceCountInWindow, windowDays: CONSISTENCY_ATTENDANCE_WINDOW_DAYS },
    },
  ]

  return {
    triggered: true,
    severity: 'info',
    confidence: null,
    evidence,
    metadata: { checkinsConsidered: window.length, attendanceCountInWindow: input.attendanceCountInWindow },
  }
}

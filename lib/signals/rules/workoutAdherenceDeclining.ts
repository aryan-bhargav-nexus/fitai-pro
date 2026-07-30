import type { RuleResult } from '../types'
import { NOT_TRIGGERED } from '../types'
import {
  WORKOUT_DECLINE_WINDOW_DAYS, WORKOUT_DECLINE_MIN_PREVIOUS_COUNT,
  WORKOUT_DECLINE_MAX_RECENT_RATIO, WORKOUT_DECLINE_MIN_ABSOLUTE_DROP,
} from '../config'

export interface WorkoutAdherenceDecliningInput {
  lifecycleStatus: string
  /** Completed workout_sessions in the most recent WORKOUT_DECLINE_WINDOW_DAYS days. */
  recentCompletedCount: number
  /** Completed workout_sessions in the WORKOUT_DECLINE_WINDOW_DAYS days before that. */
  previousCompletedCount: number
  now?: Date
}

// Session 1's audit found real logged workout-completion data
// (workout_sessions) existed but no signal read it — a member could stop
// logging workouts entirely while still attending the gym (or vice versa)
// and neither would surface. This is the completed-workout counterpart to
// evaluateAttendanceDeclining: same 14-vs-14-day comparison shape,
// deliberately MEDIUM-only for the same reason (a raw count comparison is
// real evidence, but not strong enough alone to justify HIGH severity).
export function evaluateWorkoutAdherenceDeclining(input: WorkoutAdherenceDecliningInput): RuleResult {
  if (input.lifecycleStatus !== 'active') return NOT_TRIGGERED
  if (input.previousCompletedCount < WORKOUT_DECLINE_MIN_PREVIOUS_COUNT) return NOT_TRIGGERED

  const absoluteDrop = input.previousCompletedCount - input.recentCompletedCount
  const ratioTriggered = input.recentCompletedCount <= input.previousCompletedCount * WORKOUT_DECLINE_MAX_RECENT_RATIO

  if (!ratioTriggered || absoluteDrop < WORKOUT_DECLINE_MIN_ABSOLUTE_DROP) return NOT_TRIGGERED

  const now = input.now ?? new Date()
  return {
    triggered: true,
    severity: 'medium',
    confidence: null,
    evidence: [{
      sourceType: 'workout_session_window',
      sourceId: null,
      evidenceType: 'workout_completion_decline',
      observedAt: now.toISOString(),
      evidenceData: { recentCount: input.recentCompletedCount, previousCount: input.previousCompletedCount, windowDays: WORKOUT_DECLINE_WINDOW_DAYS },
    }],
    metadata: { recentCount: input.recentCompletedCount, previousCount: input.previousCompletedCount, absoluteDrop },
  }
}

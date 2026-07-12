import { evaluateCheckinStreakRule, type CheckinRow } from './checkinStreakRule'
import { WORKOUT_TOO_EASY_RAW } from '../config'
import type { RuleResult } from '../types'

// Same reasoning as workoutTooDifficult.ts — reads the RAW answer (===5,
// matching Phase 2's own "workout_too_easy" follow-up threshold), not the
// ambiguous normalized score. Capped at 'medium': never classified HIGH,
// per the explicit Phase 3 instruction that a too-easy plan is a lower-
// stakes finding than the other streak signals.
export function evaluateWorkoutTooEasy(checkins: CheckinRow[]): RuleResult {
  return evaluateCheckinStreakRule(checkins, {
    fieldName: 'workout_difficulty_raw',
    isPoor: row => row.workout_difficulty_raw === WORKOUT_TOO_EASY_RAW,
    evidenceType: 'workout_too_easy',
    severityCap: 'medium',
  })
}

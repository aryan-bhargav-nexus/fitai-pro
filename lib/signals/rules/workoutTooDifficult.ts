import { evaluateCheckinStreakRule, type CheckinRow } from './checkinStreakRule'
import { WORKOUT_TOO_HARD_RAW } from '../config'
import type { RuleResult } from '../types'

// workout_difficulty_score (target_middle normalization) maps BOTH raw=1
// (far too difficult) and raw=5 (too easy) to score=0 — the normalized
// score cannot distinguish direction. This rule reads the RAW answer
// instead, using the same raw===1 threshold Phase 2's own follow-up rules
// engine already uses for "workout_too_hard" (lib/checkins/followupRules.ts).
export function evaluateWorkoutTooDifficult(checkins: CheckinRow[]): RuleResult {
  return evaluateCheckinStreakRule(checkins, {
    fieldName: 'workout_difficulty_raw',
    isPoor: row => row.workout_difficulty_raw === WORKOUT_TOO_HARD_RAW,
    evidenceType: 'workout_too_difficult',
  })
}

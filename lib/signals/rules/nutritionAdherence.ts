import { evaluateCheckinStreakRule, type CheckinRow } from './checkinStreakRule'
import { POOR_SCORE_THRESHOLD } from '../config'
import type { RuleResult } from '../types'

// nutrition_adherence_score is higher_better-normalized — a LOW score means
// poor adherence (the plan was hard to follow).
export function evaluateNutritionAdherenceLow(checkins: CheckinRow[]): RuleResult {
  return evaluateCheckinStreakRule(checkins, {
    fieldName: 'nutrition_adherence_score',
    isPoor: row => typeof row.nutrition_adherence_score === 'number' && row.nutrition_adherence_score <= POOR_SCORE_THRESHOLD,
    evidenceType: 'poor_nutrition_adherence_score',
  })
}

import { evaluateCheckinStreakRule, type CheckinRow } from './checkinStreakRule'
import { POOR_SCORE_THRESHOLD } from '../config'
import type { RuleResult } from '../types'

// soreness_score is lower_better-normalized — raw 5 (extreme soreness) maps
// to score 0, raw 1 (none) maps to score 100. A LOW score means HIGH
// soreness — the same "low score = bad" direction as recovery/energy/
// nutrition, even though the raw scale's meaning is inverted. Do not read
// this as "low soreness" — it is the opposite.
export function evaluateHighSoreness(checkins: CheckinRow[]): RuleResult {
  return evaluateCheckinStreakRule(checkins, {
    fieldName: 'soreness_score',
    isPoor: row => typeof row.soreness_score === 'number' && row.soreness_score <= POOR_SCORE_THRESHOLD,
    evidenceType: 'high_soreness_score',
  })
}

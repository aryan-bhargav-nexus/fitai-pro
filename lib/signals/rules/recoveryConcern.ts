import { evaluateCheckinStreakRule, type CheckinRow } from './checkinStreakRule'
import { POOR_SCORE_THRESHOLD } from '../config'
import type { RuleResult } from '../types'

// recovery_score is higher_better-normalized (Phase 2's normalize.ts) — a
// LOW score means poor recovery.
export function evaluateRecoveryConcern(checkins: CheckinRow[]): RuleResult {
  return evaluateCheckinStreakRule(checkins, {
    fieldName: 'recovery_score',
    isPoor: row => typeof row.recovery_score === 'number' && row.recovery_score <= POOR_SCORE_THRESHOLD,
    evidenceType: 'poor_recovery_score',
  })
}

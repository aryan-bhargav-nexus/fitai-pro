import { evaluateCheckinStreakRule, type CheckinRow } from './checkinStreakRule'
import { POOR_SCORE_THRESHOLD } from '../config'
import type { RuleResult } from '../types'

// energy_score is higher_better-normalized — a LOW score means low energy.
export function evaluateLowEnergy(checkins: CheckinRow[]): RuleResult {
  return evaluateCheckinStreakRule(checkins, {
    fieldName: 'energy_score',
    isPoor: row => typeof row.energy_score === 'number' && row.energy_score <= POOR_SCORE_THRESHOLD,
    evidenceType: 'low_energy_score',
  })
}

import type { RuleResult, EvidenceItem } from '../types'
import { NOT_TRIGGERED } from '../types'
import {
  STREAK_MIN_POOR_COUNT, STREAK_WINDOW_SIZE, STREAK_HIGH_SEVERITY_COUNT,
  CONFIDENCE_STREAK_MEDIUM, CONFIDENCE_STREAK_HIGH,
} from '../config'

// Shared by recovery/soreness/energy/workout-difficulty/nutrition — all 6
// of Phase 3's check-in-based signals are exactly this shape: "N of the
// last (up to) 3 completed check-ins meet a poor condition". Each specific
// rule file is a thin config wrapper around this one implementation rather
// than a near-duplicate of it.

export interface CheckinRow {
  id: string
  completed_at: string
  [key: string]: unknown
}

export interface StreakRuleConfig {
  /** The weekly_checkins column this rule reads (for evidence payloads). */
  fieldName: string
  isPoor: (row: CheckinRow) => boolean
  evidenceType: string
  /** workout.too_easy is capped at 'medium' — never classified HIGH. */
  severityCap?: 'medium'
}

/**
 * `checkins` must already be the member's completed check-ins, sorted
 * newest-first. This function does its own windowing (most recent
 * STREAK_WINDOW_SIZE) — pass in more than 3 if convenient, it's harmless.
 */
export function evaluateCheckinStreakRule(checkins: CheckinRow[], config: StreakRuleConfig): RuleResult {
  const window = checkins.slice(0, STREAK_WINDOW_SIZE)
  if (window.length < STREAK_MIN_POOR_COUNT) return NOT_TRIGGERED

  const poorRows = window.filter(config.isPoor)
  if (poorRows.length < STREAK_MIN_POOR_COUNT) return NOT_TRIGGERED

  const allPoorAndFullWindow = window.length >= STREAK_HIGH_SEVERITY_COUNT && poorRows.length === window.length
  const severity = allPoorAndFullWindow ? (config.severityCap ?? 'high') : 'medium'
  const confidence = allPoorAndFullWindow ? CONFIDENCE_STREAK_HIGH : CONFIDENCE_STREAK_MEDIUM

  const evidence: EvidenceItem[] = poorRows.map(row => ({
    sourceType: 'weekly_checkin',
    sourceId: row.id,
    evidenceType: config.evidenceType,
    observedAt: row.completed_at,
    evidenceData: { [config.fieldName]: row[config.fieldName] },
  }))

  return {
    triggered: true,
    severity,
    confidence,
    evidence,
    metadata: { poorCount: poorRows.length, windowSize: window.length },
  }
}

import type { RuleResult } from '../types'
import { NOT_TRIGGERED } from '../types'
import { DECLINE_WINDOW_DAYS, DECLINE_MIN_PREVIOUS_COUNT, DECLINE_MAX_RECENT_RATIO, DECLINE_MIN_ABSOLUTE_DROP } from '../config'

export interface AttendanceDecliningInput {
  lifecycleStatus: string
  /** Approved attendance count in the most recent DECLINE_WINDOW_DAYS days. */
  recentCount: number
  /** Approved attendance count in the DECLINE_WINDOW_DAYS days before that. */
  previousCount: number
  now?: Date
}

// Deliberately MEDIUM-only — Phase 3 does not classify attendance decline
// as HIGH severity without stronger evidence than a 14-vs-14-day comparison.
export function evaluateAttendanceDeclining(input: AttendanceDecliningInput): RuleResult {
  if (input.lifecycleStatus !== 'active') return NOT_TRIGGERED
  if (input.previousCount < DECLINE_MIN_PREVIOUS_COUNT) return NOT_TRIGGERED

  const absoluteDrop = input.previousCount - input.recentCount
  const ratioTriggered = input.recentCount <= input.previousCount * DECLINE_MAX_RECENT_RATIO

  if (!ratioTriggered || absoluteDrop < DECLINE_MIN_ABSOLUTE_DROP) return NOT_TRIGGERED

  const now = input.now ?? new Date()
  return {
    triggered: true,
    severity: 'medium',
    confidence: null,
    evidence: [{
      sourceType: 'attendance_window',
      sourceId: null,
      evidenceType: 'attendance_decline',
      observedAt: now.toISOString(),
      evidenceData: { recentCount: input.recentCount, previousCount: input.previousCount, windowDays: DECLINE_WINDOW_DAYS },
    }],
    metadata: { recentCount: input.recentCount, previousCount: input.previousCount, absoluteDrop },
  }
}

import type { RuleResult } from '../types'
import { NOT_TRIGGERED } from '../types'
import { INACTIVE_MEDIUM_DAYS, INACTIVE_HIGH_DAYS } from '../config'

const DAY_MS = 24 * 60 * 60 * 1000

export interface AttendanceInactiveInput {
  /** member_state.lifecycle_status — the single gate for "has an active
   *  plan, isn't still onboarding, isn't archived", all in one field. */
  lifecycleStatus: string
  lastApprovedCheckInAt: string | null
  /** Fallback reference point when the member has never checked in —
   *  member_state.last_plan_generated_at. */
  planGeneratedAt: string | null
  now?: Date
}

export function evaluateAttendanceInactive(input: AttendanceInactiveInput): RuleResult {
  if (input.lifecycleStatus !== 'active') return NOT_TRIGGERED

  const referenceAt = input.lastApprovedCheckInAt ?? input.planGeneratedAt
  if (!referenceAt) return NOT_TRIGGERED // no plan yet — shouldn't happen if lifecycleStatus==='active', defensive

  const now = input.now ?? new Date()
  const daysInactive = Math.floor((now.getTime() - new Date(referenceAt).getTime()) / DAY_MS)

  if (daysInactive < INACTIVE_MEDIUM_DAYS) return NOT_TRIGGERED

  const severity = daysInactive >= INACTIVE_HIGH_DAYS ? 'high' : 'medium'

  return {
    triggered: true,
    severity,
    confidence: null, // a fact (days elapsed), not a graduated N-of-M observation — see final report
    evidence: [{
      sourceType: 'attendance_window',
      sourceId: null,
      evidenceType: 'days_since_last_attendance',
      observedAt: now.toISOString(),
      evidenceData: { daysInactive, lastApprovedCheckInAt: referenceAt },
    }],
    metadata: { daysInactive },
  }
}

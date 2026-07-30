import type { RuleResult } from '../types'
import { NOT_TRIGGERED } from '../types'

export interface PlanGenerationFailedInput {
  // null = no current plan row exists at all yet (member hasn't reached
  // generation, or none has ever been attempted) — not this signal's
  // concern, distinct from "attempted and came back empty".
  currentPlanHasDays: boolean | null
}

// Always HIGH, never a soft nudge: this means the member has NO usable
// plan at all, not a declining trend. Deliberately not gated on
// lifecycleStatus (unlike bcaOverdue/attendanceInactive) — an empty current
// plan is exactly as urgent during onboarding as later.
export function evaluatePlanGenerationFailed(input: PlanGenerationFailedInput): RuleResult {
  if (input.currentPlanHasDays === null || input.currentPlanHasDays) return NOT_TRIGGERED

  return {
    triggered: true,
    severity: 'high',
    confidence: null,
    // No evidence row: member_signal_evidence.source_type is DB-constrained
    // to ('weekly_checkin', 'attendance_window', 'inbody_report') and a new
    // 'plan' source would need a migration — the signal itself is
    // sufficient signal here, no supporting evidence row needed.
    evidence: [],
    metadata: {},
  }
}

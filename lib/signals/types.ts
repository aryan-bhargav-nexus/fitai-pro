export type SignalSeverity = 'info' | 'low' | 'medium' | 'high'
export type SignalStatus = 'active' | 'resolved'

export const SIGNAL_TYPES = [
  'recovery.concern',
  'soreness.high',
  'energy.low',
  'workout.too_difficult',
  'workout.too_easy',
  'nutrition.adherence_low',
  'attendance.inactive',
  'attendance.declining',
  'bca.reassessment_overdue',
  'workout.adherence_declining',
  'consistency.positive',
  // Session 3, Part 4 — a member's CURRENT plan exists but carries zero
  // training days: the only way that happens is generate-plans' FALLBACK_
  // WORKOUT shell, persisted when AI plan generation genuinely failed (a
  // real gym_v1/individual_v1/legacy plan is never empty). Reuses the
  // existing signal/attention-feed architecture instead of new
  // notification infrastructure — see lib/signals/rules/planGenerationFailed.ts.
  'plan.generation_failed',
] as const

export type SignalType = (typeof SIGNAL_TYPES)[number]

export function isKnownSignalType(value: string): value is SignalType {
  return (SIGNAL_TYPES as readonly string[]).includes(value)
}

export interface EvidenceItem {
  sourceType: 'weekly_checkin' | 'attendance_window' | 'inbody_report' | 'workout_session_window'
  sourceId: string | null
  evidenceType: string
  observedAt: string
  evidenceData: Record<string, unknown>
}

// The output of a pure rule function — no I/O, no randomness, same input
// always produces the same output.
export interface RuleResult {
  triggered: boolean
  severity: SignalSeverity | null
  confidence: number | null
  evidence: EvidenceItem[]
  metadata: Record<string, unknown>
}

export const NOT_TRIGGERED: RuleResult = { triggered: false, severity: null, confidence: null, evidence: [], metadata: {} }

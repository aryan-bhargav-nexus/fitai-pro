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
  'consistency.positive',
] as const

export type SignalType = (typeof SIGNAL_TYPES)[number]

export function isKnownSignalType(value: string): value is SignalType {
  return (SIGNAL_TYPES as readonly string[]).includes(value)
}

export interface EvidenceItem {
  sourceType: 'weekly_checkin' | 'attendance_window' | 'inbody_report'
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

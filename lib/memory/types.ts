export type MemoryStatus = 'active' | 'weakened' | 'superseded' | 'retired'
export type ConfidenceLevel = 'low' | 'medium' | 'high'
export type MemorySourceType = 'profile' | 'member_signal'

// The 7 approved Phase 5A categories. positive_consistency is a deliberate,
// minimal addition beyond the 6 originally recommended categories — it
// covers Phase 3's consistency.positive signal, which is a nutrition +
// workout + attendance composite and doesn't cleanly belong to any single
// one of the other categories (see the Phase 5A report's rationale).
export const MEMORY_TYPES = [
  'recovery_pattern',
  'workout_response',
  'nutrition_behavior',
  'attendance_pattern',
  'bca_progress_pattern',
  'positive_consistency',
  'goal_profile_fact',
] as const
export type MemoryType = (typeof MEMORY_TYPES)[number]

export function isKnownMemoryType(value: string): value is MemoryType {
  return (MEMORY_TYPES as readonly string[]).includes(value)
}

// The output of a pure candidate generator — not yet persisted, not yet
// validated against the registry. No I/O, no randomness.
export interface MemoryCandidate {
  memberId: string
  gymId: string | null
  memoryType: MemoryType
  memoryKey: string
  value: string
  normalizedValue: string
  sourceType: MemorySourceType
  sourceId: string
  evidenceType: string
  observedValue: string | null
  observedAt: string
}

export interface CandidateValidationResult {
  valid: boolean
  reason?: string
}

export type ReconcileOutcome = 'created' | 'reinforced' | 'contradicted' | 'superseded' | 'weakened' | 'retired' | 'ignored' | 'rejected'

export interface MemoryRow {
  id: string
  gym_id: string | null
  member_id: string
  memory_type: string
  memory_key: string
  memory_value: string
  normalized_value: string
  status: MemoryStatus
  confidence_score: number
  reinforcement_count: number
  contradiction_count: number
  first_observed_at: string
  last_observed_at: string
  superseded_at: string | null
  superseded_by: string | null
  created_at: string
  updated_at: string
}

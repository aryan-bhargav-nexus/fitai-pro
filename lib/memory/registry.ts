import type { MemoryType, MemorySourceType } from './types'

export interface MemoryKeyDefinition {
  memoryType: MemoryType
  memoryKey: string
  description: string
  sourceType: MemorySourceType
  /** member_signals.signal_type this key is derived from (sourceType === 'member_signal' only). */
  sourceSignalType?: string
  /** profiles column this key is derived from (sourceType === 'profile' only). */
  sourceProfileField?: string
  /** A changed value SUPERSEDES the old memory rather than contradicting/reinforcing it. Profile facts only. */
  supersedable: boolean
  /** Whether this key decays via lib/memory/config.ts's staleness windows. */
  staleable: boolean
  /** Same-memory-type keys whose becoming active contradicts this one, and vice versa. */
  opposingKeys: string[]
  /** Always 1 in Phase 5A: Phase 3 signals already guarantee sufficient internal evidence before existing. */
  minEvidenceCount: number
}

function key(memoryType: string, memoryKey: string): string {
  return `${memoryType}:${memoryKey}`
}

const DEFINITIONS: MemoryKeyDefinition[] = [
  {
    memoryType: 'recovery_pattern', memoryKey: 'recurring_poor_recovery',
    description: 'Member has a recurring pattern of poor recovery across multiple observation periods.',
    sourceType: 'member_signal', sourceSignalType: 'recovery.concern',
    supersedable: false, staleable: true, opposingKeys: [], minEvidenceCount: 1,
  },
  {
    memoryType: 'recovery_pattern', memoryKey: 'recurring_high_soreness',
    description: 'Member has a recurring pattern of high soreness across multiple observation periods.',
    sourceType: 'member_signal', sourceSignalType: 'soreness.high',
    supersedable: false, staleable: true, opposingKeys: [], minEvidenceCount: 1,
  },
  {
    memoryType: 'recovery_pattern', memoryKey: 'recurring_low_energy',
    description: 'Member has a recurring pattern of low energy across multiple observation periods.',
    sourceType: 'member_signal', sourceSignalType: 'energy.low',
    supersedable: false, staleable: true, opposingKeys: [], minEvidenceCount: 1,
  },
  {
    memoryType: 'workout_response', memoryKey: 'consistently_too_difficult',
    description: 'Member repeatedly reports their workout as far too difficult.',
    sourceType: 'member_signal', sourceSignalType: 'workout.too_difficult',
    supersedable: false, staleable: true, opposingKeys: ['consistently_too_easy'], minEvidenceCount: 1,
  },
  {
    memoryType: 'workout_response', memoryKey: 'consistently_too_easy',
    description: 'Member repeatedly reports their workout as too easy.',
    sourceType: 'member_signal', sourceSignalType: 'workout.too_easy',
    supersedable: false, staleable: true, opposingKeys: ['consistently_too_difficult'], minEvidenceCount: 1,
  },
  {
    memoryType: 'nutrition_behavior', memoryKey: 'recurring_low_adherence',
    description: 'Member has a recurring pattern of low nutrition-plan adherence.',
    sourceType: 'member_signal', sourceSignalType: 'nutrition.adherence_low',
    supersedable: false, staleable: true, opposingKeys: [], minEvidenceCount: 1,
  },
  {
    memoryType: 'attendance_pattern', memoryKey: 'recurring_inactivity',
    description: 'Member has a recurring pattern of extended attendance inactivity.',
    sourceType: 'member_signal', sourceSignalType: 'attendance.inactive',
    supersedable: false, staleable: true, opposingKeys: [], minEvidenceCount: 1,
  },
  {
    memoryType: 'attendance_pattern', memoryKey: 'declining_attendance',
    description: 'Member has a recurring pattern of declining attendance.',
    sourceType: 'member_signal', sourceSignalType: 'attendance.declining',
    supersedable: false, staleable: true, opposingKeys: [], minEvidenceCount: 1,
  },
  {
    memoryType: 'bca_progress_pattern', memoryKey: 'reassessment_frequently_overdue',
    description: 'Member frequently falls overdue for body-composition reassessment.',
    sourceType: 'member_signal', sourceSignalType: 'bca.reassessment_overdue',
    supersedable: false, staleable: false, opposingKeys: [], minEvidenceCount: 1,
  },
  {
    memoryType: 'positive_consistency', memoryKey: 'consistently_strong_engagement',
    description: 'Member shows a recurring pattern of strong, consistent check-ins, nutrition, workout fit and attendance.',
    sourceType: 'member_signal', sourceSignalType: 'consistency.positive',
    supersedable: false, staleable: true, opposingKeys: [], minEvidenceCount: 1,
  },
  {
    memoryType: 'goal_profile_fact', memoryKey: 'primary_goal',
    description: "The member's current stated primary fitness goal.",
    sourceType: 'profile', sourceProfileField: 'primary_goal',
    supersedable: true, staleable: false, opposingKeys: [], minEvidenceCount: 1,
  },
  {
    memoryType: 'goal_profile_fact', memoryKey: 'training_availability',
    description: "The member's current stated training days-per-week availability.",
    sourceType: 'profile', sourceProfileField: 'days_available',
    supersedable: true, staleable: false, opposingKeys: [], minEvidenceCount: 1,
  },
  {
    memoryType: 'goal_profile_fact', memoryKey: 'equipment_availability',
    description: "The member's current stated available equipment.",
    sourceType: 'profile', sourceProfileField: 'available_equipment',
    supersedable: true, staleable: false, opposingKeys: [], minEvidenceCount: 1,
  },
  {
    memoryType: 'goal_profile_fact', memoryKey: 'dietary_preference',
    description: "The member's current stated dietary preference.",
    sourceType: 'profile', sourceProfileField: 'dietary_preference',
    supersedable: true, staleable: false, opposingKeys: [], minEvidenceCount: 1,
  },
]

export const MEMORY_REGISTRY: Record<string, MemoryKeyDefinition> = Object.fromEntries(
  DEFINITIONS.map(d => [key(d.memoryType, d.memoryKey), d]),
)

export function getMemoryDefinition(memoryType: string, memoryKey: string): MemoryKeyDefinition | undefined {
  return MEMORY_REGISTRY[key(memoryType, memoryKey)]
}

export function isKnownMemoryKey(memoryType: string, memoryKey: string): boolean {
  return getMemoryDefinition(memoryType, memoryKey) !== undefined
}

/** signal_type -> its registry definition, for the signal generator. */
export const SIGNAL_TYPE_TO_MEMORY_DEFINITION: Record<string, MemoryKeyDefinition> = Object.fromEntries(
  DEFINITIONS.filter(d => d.sourceType === 'member_signal' && d.sourceSignalType)
    .map(d => [d.sourceSignalType as string, d]),
)

/** profiles column -> its registry definition, for the profile generator. */
export const PROFILE_FIELD_TO_MEMORY_DEFINITION: Record<string, MemoryKeyDefinition> = Object.fromEntries(
  DEFINITIONS.filter(d => d.sourceType === 'profile' && d.sourceProfileField)
    .map(d => [d.sourceProfileField as string, d]),
)

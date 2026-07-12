import type { MemoryStatus, MemoryType } from './types'
import type { MemoryKeyDefinition } from './registry'
import {
  clampConfidence, WEAKENED_THRESHOLD, RETIRED_THRESHOLD, STALENESS_WINDOW_DAYS,
} from './config'

// Pure, deterministic, side-effect-free core logic — no I/O, no randomness,
// safe to unit test directly.

export type MemoryAction = 'create' | 'reinforce' | 'ignore' | 'supersede'

/**
 * Decides what should happen to a candidate given whatever CURRENT
 * (active/weakened) memory already exists for the same (member, type, key).
 * Does not decide contradiction of OPPOSING keys — that's evaluated
 * separately per candidate, once per opposing key present (see
 * lib/services/memberMemory.ts).
 */
export function determineMemoryAction(input: {
  existingNormalizedValue: string | null
  candidateNormalizedValue: string
  hasExistingEvidenceForThisSource: boolean
  supersedable: boolean
}): MemoryAction {
  if (input.existingNormalizedValue === null) return 'create'
  if (input.existingNormalizedValue === input.candidateNormalizedValue) {
    return input.hasExistingEvidenceForThisSource ? 'ignore' : 'reinforce'
  }
  // Value changed for an existing key. Supersedable (profile-fact) keys
  // retire the old value and activate the new one. Non-supersedable
  // (pattern) keys have a constant normalized value by construction
  // (lib/memory/normalize.ts) — reaching this branch would mean the
  // pattern's canonical label itself changed, which never happens; treated
  // as reinforcement rather than silently dropping the observation.
  return input.supersedable ? 'supersede' : 'reinforce'
}

export function calculateMemoryConfidence(current: number, delta: number): number {
  return clampConfidence(current + delta)
}

/**
 * previousStatus 'superseded'/'retired' are terminal — a rebuild/evaluation
 * never revives them (a genuinely recurring pattern creates a NEW memory
 * row instead, mirroring member_signals' own recurrence-creates-new-row rule).
 */
export function determineMemoryLifecycle(previousStatus: MemoryStatus, confidenceScore: number): MemoryStatus {
  if (previousStatus === 'superseded' || previousStatus === 'retired') return previousStatus
  if (previousStatus === 'weakened' && confidenceScore <= RETIRED_THRESHOLD) return 'retired'
  if (confidenceScore < WEAKENED_THRESHOLD) return 'weakened'
  return 'active'
}

/**
 * A memory is due for one staleness decay when it hasn't been observed
 * again for at least its category's window AND hasn't already decayed
 * within that same window — naturally idempotent for repeated same-day
 * rebuilds without a separate "last decayed at" field.
 */
export function isDueForStalenessDecay(input: {
  memoryType: MemoryType
  lastObservedAt: string
  updatedAt: string
  now?: Date
}): boolean {
  const windowDays = STALENESS_WINDOW_DAYS[input.memoryType]
  if (windowDays == null) return false
  const now = input.now ?? new Date()
  const windowMs = windowDays * 24 * 60 * 60 * 1000
  const sinceObserved = now.getTime() - new Date(input.lastObservedAt).getTime()
  const sinceUpdated = now.getTime() - new Date(input.updatedAt).getTime()
  return sinceObserved >= windowMs && sinceUpdated >= windowMs
}

export function isOpposingKey(def: MemoryKeyDefinition, otherMemoryKey: string): boolean {
  return def.opposingKeys.includes(otherMemoryKey)
}

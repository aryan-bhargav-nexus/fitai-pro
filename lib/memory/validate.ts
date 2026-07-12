import type { MemoryCandidate, CandidateValidationResult } from './types'
import { isKnownMemoryType } from './types'
import { getMemoryDefinition } from './registry'

const FUTURE_TOLERANCE_MS = 60_000 // clock-skew tolerance

export function validateMemoryCandidate(candidate: MemoryCandidate, now: Date = new Date()): CandidateValidationResult {
  if (!candidate.memberId) return { valid: false, reason: 'missing memberId' }
  if (!isKnownMemoryType(candidate.memoryType)) return { valid: false, reason: `unknown memory type: ${candidate.memoryType}` }

  const def = getMemoryDefinition(candidate.memoryType, candidate.memoryKey)
  if (!def) return { valid: false, reason: `unknown memory key: ${candidate.memoryType}:${candidate.memoryKey}` }
  if (def.sourceType !== candidate.sourceType) return { valid: false, reason: 'source type does not match registry for this key' }

  if (!candidate.value.trim() || !candidate.normalizedValue.trim()) return { valid: false, reason: 'empty value' }
  if (!candidate.sourceId) return { valid: false, reason: 'missing sourceId' }

  const observedAtMs = new Date(candidate.observedAt).getTime()
  if (Number.isNaN(observedAtMs)) return { valid: false, reason: 'invalid observedAt' }
  if (observedAtMs > now.getTime() + FUTURE_TOLERANCE_MS) return { valid: false, reason: 'observedAt is in the future' }

  return { valid: true }
}

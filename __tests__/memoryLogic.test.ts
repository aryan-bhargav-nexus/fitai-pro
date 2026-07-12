import { describe, it, expect } from 'vitest'
import { validateMemoryCandidate } from '@/lib/memory/validate'
import {
  determineMemoryAction, calculateMemoryConfidence, determineMemoryLifecycle, isDueForStalenessDecay,
} from '@/lib/memory/logic'
import { confidenceLevel, WEAKENED_THRESHOLD, RETIRED_THRESHOLD, CONFIDENCE_MAX, CONFIDENCE_MIN } from '@/lib/memory/config'
import type { MemoryCandidate } from '@/lib/memory/types'

const NOW = new Date('2026-07-12T12:00:00Z')

function candidate(overrides: Partial<MemoryCandidate> = {}): MemoryCandidate {
  return {
    memberId: 'member-1', gymId: 'gym-1', memoryType: 'recovery_pattern', memoryKey: 'recurring_poor_recovery',
    value: 'Member has a recurring pattern of poor recovery.', normalizedValue: 'recurring_poor_recovery',
    sourceType: 'member_signal', sourceId: '11111111-1111-4111-8111-000000000001', evidenceType: 'active_signal',
    observedValue: 'medium', observedAt: NOW.toISOString(),
    ...overrides,
  }
}

describe('validateMemoryCandidate', () => {
  it('accepts a valid candidate', () => {
    expect(validateMemoryCandidate(candidate(), NOW)).toEqual({ valid: true })
  })

  it('rejects an unknown memory type', () => {
    const result = validateMemoryCandidate(candidate({ memoryType: 'made_up' as never }), NOW)
    expect(result.valid).toBe(false)
  })

  it('rejects an unknown memory key under a known type', () => {
    const result = validateMemoryCandidate(candidate({ memoryKey: 'not_a_real_key' }), NOW)
    expect(result.valid).toBe(false)
  })

  it('rejects a source type mismatch with the registry', () => {
    const result = validateMemoryCandidate(candidate({ sourceType: 'profile' }), NOW)
    expect(result.valid).toBe(false)
  })

  it('rejects an empty value', () => {
    expect(validateMemoryCandidate(candidate({ value: '   ' }), NOW).valid).toBe(false)
    expect(validateMemoryCandidate(candidate({ normalizedValue: '' }), NOW).valid).toBe(false)
  })

  it('rejects a missing sourceId', () => {
    expect(validateMemoryCandidate(candidate({ sourceId: '' }), NOW).valid).toBe(false)
  })

  it('rejects an invalid observedAt', () => {
    expect(validateMemoryCandidate(candidate({ observedAt: 'not-a-date' }), NOW).valid).toBe(false)
  })

  it('rejects an observedAt materially in the future', () => {
    const future = new Date(NOW.getTime() + 60 * 60 * 1000).toISOString()
    expect(validateMemoryCandidate(candidate({ observedAt: future }), NOW).valid).toBe(false)
  })
})

describe('determineMemoryAction', () => {
  it('creates when no existing memory exists for the key', () => {
    expect(determineMemoryAction({ existingNormalizedValue: null, candidateNormalizedValue: 'x', hasExistingEvidenceForThisSource: false, supersedable: false })).toBe('create')
  })

  it('reinforces when the value matches and evidence is new', () => {
    expect(determineMemoryAction({ existingNormalizedValue: 'x', candidateNormalizedValue: 'x', hasExistingEvidenceForThisSource: false, supersedable: false })).toBe('reinforce')
  })

  it('ignores when the value matches and evidence already exists (idempotent reprocessing)', () => {
    expect(determineMemoryAction({ existingNormalizedValue: 'x', candidateNormalizedValue: 'x', hasExistingEvidenceForThisSource: true, supersedable: false })).toBe('ignore')
  })

  it('supersedes when the value changed on a supersedable key', () => {
    expect(determineMemoryAction({ existingNormalizedValue: 'fat_loss', candidateNormalizedValue: 'muscle_gain', hasExistingEvidenceForThisSource: false, supersedable: true })).toBe('supersede')
  })

  it('falls back to reinforce when the value "changed" on a non-supersedable key (defensive — should not normally occur)', () => {
    expect(determineMemoryAction({ existingNormalizedValue: 'a', candidateNormalizedValue: 'b', hasExistingEvidenceForThisSource: false, supersedable: false })).toBe('reinforce')
  })
})

describe('calculateMemoryConfidence', () => {
  it('applies a positive delta and clamps at the max', () => {
    expect(calculateMemoryConfidence(95, 15)).toBe(CONFIDENCE_MAX)
  })
  it('applies a negative delta and clamps at the min', () => {
    expect(calculateMemoryConfidence(10, -30)).toBe(CONFIDENCE_MIN)
  })
  it('applies a normal delta without clamping', () => {
    expect(calculateMemoryConfidence(50, 15)).toBe(65)
  })
})

describe('confidenceLevel bands', () => {
  it('maps scores to low/medium/high', () => {
    expect(confidenceLevel(0)).toBe('low')
    expect(confidenceLevel(39)).toBe('low')
    expect(confidenceLevel(40)).toBe('medium')
    expect(confidenceLevel(74)).toBe('medium')
    expect(confidenceLevel(75)).toBe('high')
    expect(confidenceLevel(100)).toBe('high')
  })
})

describe('determineMemoryLifecycle', () => {
  it('stays active above the weakened threshold', () => {
    expect(determineMemoryLifecycle('active', WEAKENED_THRESHOLD)).toBe('active')
  })
  it('becomes weakened below the threshold', () => {
    expect(determineMemoryLifecycle('active', WEAKENED_THRESHOLD - 1)).toBe('weakened')
  })
  it('a weakened memory reinforced back above the threshold becomes active again', () => {
    expect(determineMemoryLifecycle('weakened', WEAKENED_THRESHOLD)).toBe('active')
  })
  it('a weakened memory that bottoms out becomes retired', () => {
    expect(determineMemoryLifecycle('weakened', RETIRED_THRESHOLD)).toBe('retired')
  })
  it('an active memory does not skip straight to retired even at zero (must pass through weakened)', () => {
    expect(determineMemoryLifecycle('active', RETIRED_THRESHOLD)).toBe('weakened')
  })
  it('superseded and retired are terminal — never revived by a confidence change', () => {
    expect(determineMemoryLifecycle('superseded', 100)).toBe('superseded')
    expect(determineMemoryLifecycle('retired', 100)).toBe('retired')
  })
})

describe('isDueForStalenessDecay', () => {
  it('a staleable type past its window with no recent update is due', () => {
    const old = new Date(NOW.getTime() - 61 * 24 * 60 * 60 * 1000).toISOString() // 61 days, window is 60
    expect(isDueForStalenessDecay({ memoryType: 'recovery_pattern', lastObservedAt: old, updatedAt: old, now: NOW })).toBe(true)
  })

  it('a staleable type within its window is not due', () => {
    const recent = new Date(NOW.getTime() - 10 * 24 * 60 * 60 * 1000).toISOString()
    expect(isDueForStalenessDecay({ memoryType: 'recovery_pattern', lastObservedAt: recent, updatedAt: recent, now: NOW })).toBe(false)
  })

  it('a non-staleable type (goal_profile_fact) is never due regardless of age', () => {
    const veryOld = new Date(NOW.getTime() - 5000 * 24 * 60 * 60 * 1000).toISOString()
    expect(isDueForStalenessDecay({ memoryType: 'goal_profile_fact', lastObservedAt: veryOld, updatedAt: veryOld, now: NOW })).toBe(false)
  })

  it('already recently decayed (updated_at within the window) is not due again — naturally idempotent for repeated same-day rebuilds', () => {
    const oldObservation = new Date(NOW.getTime() - 90 * 24 * 60 * 60 * 1000).toISOString()
    const recentDecay = new Date(NOW.getTime() - 1 * 24 * 60 * 60 * 1000).toISOString() // decayed yesterday
    expect(isDueForStalenessDecay({ memoryType: 'recovery_pattern', lastObservedAt: oldObservation, updatedAt: recentDecay, now: NOW })).toBe(false)
  })

  it('bca_progress_pattern does not decay (never mapped to a staleness window)', () => {
    const veryOld = new Date(NOW.getTime() - 5000 * 24 * 60 * 60 * 1000).toISOString()
    expect(isDueForStalenessDecay({ memoryType: 'bca_progress_pattern', lastObservedAt: veryOld, updatedAt: veryOld, now: NOW })).toBe(false)
  })
})

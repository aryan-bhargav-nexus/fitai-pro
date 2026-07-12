import { describe, it, expect } from 'vitest'
import { generateProfileMemoryCandidates, type ProfileForMemory } from '@/lib/memory/generators/profileGenerator'
import { generateSignalMemoryCandidates, type ActiveSignalForMemory } from '@/lib/memory/generators/signalGenerator'

const NOW = new Date('2026-07-12T12:00:00Z')

describe('generateProfileMemoryCandidates', () => {
  const baseProfile: ProfileForMemory = {
    id: 'member-1', gym_id: 'gym-1', primary_goal: 'fat_loss', days_available: 4,
    available_equipment: ['Dumbbells', 'Barbell'], dietary_preference: 'vegetarian',
  }

  it('produces one candidate per non-null approved field', () => {
    const candidates = generateProfileMemoryCandidates(baseProfile, NOW)
    expect(candidates).toHaveLength(4)
    const keys = candidates.map(c => c.memoryKey).sort()
    expect(keys).toEqual(['dietary_preference', 'equipment_availability', 'primary_goal', 'training_availability'].sort())
  })

  it('all candidates are memory_type goal_profile_fact, sourced from profile, member/gym scoped correctly', () => {
    for (const c of generateProfileMemoryCandidates(baseProfile, NOW)) {
      expect(c.memoryType).toBe('goal_profile_fact')
      expect(c.sourceType).toBe('profile')
      expect(c.memberId).toBe('member-1')
      expect(c.gymId).toBe('gym-1')
      expect(c.sourceId).toBe('member-1')
    }
  })

  it('skips null fields entirely rather than producing an empty-value candidate', () => {
    const partial: ProfileForMemory = { id: 'member-2', gym_id: null, primary_goal: null, days_available: null, available_equipment: null, dietary_preference: 'vegan' }
    const candidates = generateProfileMemoryCandidates(partial, NOW)
    expect(candidates).toHaveLength(1)
    expect(candidates[0].memoryKey).toBe('dietary_preference')
  })

  it('skips an empty equipment array rather than producing an empty-value candidate', () => {
    const partial: ProfileForMemory = { id: 'member-3', gym_id: 'gym-1', primary_goal: null, days_available: null, available_equipment: [], dietary_preference: null }
    expect(generateProfileMemoryCandidates(partial, NOW)).toHaveLength(0)
  })

  it('never generates a candidate for injury/medical/allergen fields even if present on the object', () => {
    const withExtra = { ...baseProfile, injury_history: 'knee injury', medical_considerations: 'asthma' } as ProfileForMemory & Record<string, unknown>
    const candidates = generateProfileMemoryCandidates(withExtra, NOW)
    expect(candidates.some(c => c.memoryKey.includes('injury') || c.memoryKey.includes('medical'))).toBe(false)
  })
})

describe('generateSignalMemoryCandidates', () => {
  function signal(overrides: Partial<ActiveSignalForMemory>): ActiveSignalForMemory {
    return {
      id: '11111111-1111-4111-8111-000000000001', member_id: 'member-1', gym_id: 'gym-1',
      signal_type: 'recovery.concern', severity: 'medium', last_detected_at: NOW.toISOString(),
      ...overrides,
    }
  }

  it('maps a mapped signal type to exactly one candidate', () => {
    const candidates = generateSignalMemoryCandidates([signal({})])
    expect(candidates).toHaveLength(1)
    expect(candidates[0].memoryType).toBe('recovery_pattern')
    expect(candidates[0].memoryKey).toBe('recurring_poor_recovery')
    expect(candidates[0].sourceType).toBe('member_signal')
    expect(candidates[0].sourceId).toBe(signal({}).id)
    expect(candidates[0].observedValue).toBe('medium')
  })

  it('produces zero candidates for all 10 signal types combined that are not empty (sanity: at least the 10 approved types all resolve or are skipped safely)', () => {
    const allTypes = [
      'recovery.concern', 'soreness.high', 'energy.low', 'workout.too_difficult', 'workout.too_easy',
      'nutrition.adherence_low', 'attendance.inactive', 'attendance.declining', 'bca.reassessment_overdue', 'consistency.positive',
    ]
    const signals = allTypes.map((t, i) => signal({ id: `11111111-1111-4111-8111-00000000000${i}`, signal_type: t }))
    const candidates = generateSignalMemoryCandidates(signals)
    expect(candidates).toHaveLength(10) // all 10 are mapped in the registry
  })

  it('skips an unmapped/unknown signal type without throwing', () => {
    const candidates = generateSignalMemoryCandidates([signal({ signal_type: 'not.a.real.signal' })])
    expect(candidates).toHaveLength(0)
  })

  it('each mapped signal type produces a candidate with a constant, canonical normalized value', () => {
    const c1 = generateSignalMemoryCandidates([signal({ signal_type: 'workout.too_difficult' })])[0]
    const c2 = generateSignalMemoryCandidates([signal({ signal_type: 'workout.too_difficult', severity: 'high' })])[0]
    expect(c1.normalizedValue).toBe(c2.normalizedValue)
  })
})

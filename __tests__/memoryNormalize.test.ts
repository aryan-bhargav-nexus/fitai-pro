import { describe, it, expect } from 'vitest'
import { normalizeMemoryValue } from '@/lib/memory/normalize'
import { getMemoryDefinition } from '@/lib/memory/registry'

const primaryGoal = getMemoryDefinition('goal_profile_fact', 'primary_goal')!
const trainingAvailability = getMemoryDefinition('goal_profile_fact', 'training_availability')!
const equipment = getMemoryDefinition('goal_profile_fact', 'equipment_availability')!
const dietary = getMemoryDefinition('goal_profile_fact', 'dietary_preference')!
const recoveryPattern = getMemoryDefinition('recovery_pattern', 'recurring_poor_recovery')!

describe('normalizeMemoryValue — profile facts', () => {
  it('normalizes casing and whitespace to the same value', () => {
    const a = normalizeMemoryValue(dietary, 'Vegetarian')
    const b = normalizeMemoryValue(dietary, 'vegetarian')
    const c = normalizeMemoryValue(dietary, '  vegetarian  ')
    expect(a.normalizedValue).toBe(b.normalizedValue)
    expect(b.normalizedValue).toBe(c.normalizedValue)
  })

  it('genuinely different values do not normalize the same', () => {
    const a = normalizeMemoryValue(dietary, 'vegetarian')
    const b = normalizeMemoryValue(dietary, 'vegan')
    expect(a.normalizedValue).not.toBe(b.normalizedValue)
  })

  it('training_availability produces a readable value and a bare numeric normalized form', () => {
    const result = normalizeMemoryValue(trainingAvailability, '4')
    expect(result.value).toBe('4 days per week')
    expect(result.normalizedValue).toBe('4')
  })

  it('equipment_availability is order-independent and case-insensitive', () => {
    const a = normalizeMemoryValue(equipment, ['Dumbbells', 'Barbell'])
    const b = normalizeMemoryValue(equipment, ['barbell', 'dumbbells'])
    expect(a.normalizedValue).toBe(b.normalizedValue)
  })

  it('equipment_availability with a genuinely different set does not match', () => {
    const a = normalizeMemoryValue(equipment, ['Dumbbells'])
    const b = normalizeMemoryValue(equipment, ['Dumbbells', 'Barbell'])
    expect(a.normalizedValue).not.toBe(b.normalizedValue)
  })

  it('primary_goal normalizes case', () => {
    const a = normalizeMemoryValue(primaryGoal, 'fat_loss')
    const b = normalizeMemoryValue(primaryGoal, 'FAT_LOSS')
    expect(a.normalizedValue).toBe(b.normalizedValue)
  })
})

describe('normalizeMemoryValue — pattern memories', () => {
  it('produces a constant, canonical normalized value equal to the memory key', () => {
    const result = normalizeMemoryValue(recoveryPattern, recoveryPattern.memoryKey)
    expect(result.normalizedValue).toBe('recurring_poor_recovery')
  })

  it('is stable across repeated calls (deterministic)', () => {
    const a = normalizeMemoryValue(recoveryPattern, recoveryPattern.memoryKey)
    const b = normalizeMemoryValue(recoveryPattern, recoveryPattern.memoryKey)
    expect(a).toEqual(b)
  })
})

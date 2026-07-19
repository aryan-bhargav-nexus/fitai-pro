import { describe, it, expect } from 'vitest'
import {
  resolveEquipmentTags, filterExercisesByEquipment, findSubstitute, getExerciseById, EXERCISE_LIBRARY,
} from '@/lib/individual/exerciseLibrary'

describe('resolveEquipmentTags', () => {
  it('always includes bodyweight regardless of selection', () => {
    const tags = resolveEquipmentTags([])
    expect(tags.has('bodyweight')).toBe(true)
  })

  it('maps raw onboarding labels to equipment tags', () => {
    const tags = resolveEquipmentTags(['Dumbbells', 'Bench'])
    expect(tags.has('dumbbells')).toBe(true)
    expect(tags.has('bench')).toBe(true)
    expect(tags.has('barbell')).toBe(false)
  })

  it('"Full commercial gym" assumes standard equipment but never hack squat machine', () => {
    const tags = resolveEquipmentTags(['Full commercial gym'])
    expect(tags.has('barbell')).toBe(true)
    expect(tags.has('squat_rack')).toBe(true)
    expect(tags.has('cable_machine')).toBe(true)
    expect(tags.has('hack_squat_machine')).toBe(false)
  })

  it('ignores unrecognized labels without throwing', () => {
    const tags = resolveEquipmentTags(['Some Future Equipment'])
    expect(tags.has('bodyweight')).toBe(true)
  })
})

describe('filterExercisesByEquipment — Rule 3, equipment is a hard constraint', () => {
  it('bodyweight-only user never receives an exercise requiring other equipment', () => {
    const tags = resolveEquipmentTags(['Bodyweight only'])
    const filtered = filterExercisesByEquipment(tags)
    expect(filtered.length).toBeGreaterThan(0)
    for (const ex of filtered) {
      expect(ex.equipment.some(e => tags.has(e))).toBe(true)
    }
  })

  it('never returns hack squat for a full commercial gym profile (Part 3 example)', () => {
    const tags = resolveEquipmentTags(['Full commercial gym'])
    const filtered = filterExercisesByEquipment(tags)
    expect(filtered.find(ex => ex.exercise_id === 'hack_squat')).toBeUndefined()
  })

  it('dumbbells-and-bench-only user gets a real, non-empty candidate set covering multiple patterns', () => {
    const tags = resolveEquipmentTags(['Dumbbells', 'Bench'])
    const filtered = filterExercisesByEquipment(tags)
    const patterns = new Set(filtered.map(ex => ex.movement_pattern))
    expect(patterns.has('squat')).toBe(true)
    expect(patterns.has('horizontal_push')).toBe(true)
    expect(filtered.find(ex => ex.exercise_id === 'back_squat')).toBeUndefined() // needs barbell+rack
  })

  it('every exercise in the library resolves to at least one equipment tag under full gym + bodyweight', () => {
    // Sanity check on the library itself: nothing is permanently unreachable
    // except the deliberately-specialized hack squat machine tag.
    const tags = resolveEquipmentTags(['Full commercial gym', 'Kettlebells', 'Resistance bands', 'Pull-up bar', 'Treadmill', 'Stationary bike', 'Rowing machine'])
    const filtered = filterExercisesByEquipment(tags)
    const unreachable = EXERCISE_LIBRARY.filter(ex => !filtered.includes(ex))
    expect(unreachable.every(ex => ex.equipment.includes('hack_squat_machine') && ex.equipment.length === 1)).toBe(true)
  })
})

describe('findSubstitute — Rule 4, substitutions preserve intent', () => {
  it('substitutes hack squat with something in the same substitution family when unavailable', () => {
    const tags = resolveEquipmentTags(['Full commercial gym'])
    const sub = findSubstitute('hack_squat', tags)
    expect(sub).not.toBeNull()
    expect(sub!.substitution_family).toBe('squat_quad_dominant')
    expect(sub!.exercise_id).not.toBe('hack_squat')
  })

  it('does not substitute a squat exercise with an unrelated movement pattern', () => {
    const tags = resolveEquipmentTags(['Dumbbells'])
    const sub = findSubstitute('back_squat', tags)
    expect(sub).not.toBeNull()
    expect(['squat', 'single_leg']).toContain(sub!.movement_pattern)
  })

  it('returns null for an unknown exercise id', () => {
    const tags = resolveEquipmentTags(['Full commercial gym'])
    expect(findSubstitute('not_a_real_exercise', tags)).toBeNull()
  })
})

describe('getExerciseById', () => {
  it('resolves every substitution target used in tests', () => {
    expect(getExerciseById('hack_squat')?.name).toBe('Hack Squat')
    expect(getExerciseById('goblet_squat')).toBeDefined()
  })
})

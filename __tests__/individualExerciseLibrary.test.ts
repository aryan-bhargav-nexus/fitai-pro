import { describe, it, expect } from 'vitest'
import {
  resolveEquipmentTags, filterExercisesByEquipment, findSubstitute, getExerciseById, EXERCISE_LIBRARY,
  type TrackingModality,
} from '@/lib/individual/exerciseLibrary'

const VALID_MODALITIES: TrackingModality[] = ['load_reps', 'reps_only', 'duration', 'load_duration']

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

// Phase 2B/2B.1 — Workout Logging's authoritative tracking-modality catalog.
// These guard the two properties the whole downstream schema depends on:
// every Individual exercise has a valid modality (workout_session_exercises.
// tracking_modality is NOT NULL with a 4-value CHECK constraint — an
// invalid/missing value here would fail that constraint at snapshot time),
// and exercise_id stays unique and stable (it's the historical identity
// key — see lib/individual/planSchema.ts and Phase 2A's exercise-identity
// architecture).
describe('EXERCISE_LIBRARY — tracking modality catalog completeness', () => {
  it('every exercise has a tracking_modality', () => {
    for (const ex of EXERCISE_LIBRARY) {
      expect(ex.tracking_modality, `${ex.exercise_id} is missing tracking_modality`).toBeDefined()
    }
  })

  it('every tracking_modality is one of the four V1-valid values', () => {
    for (const ex of EXERCISE_LIBRARY) {
      expect(VALID_MODALITIES, `${ex.exercise_id} has an invalid tracking_modality: ${ex.tracking_modality}`).toContain(ex.tracking_modality)
    }
  })

  it('every exercise_id is present and non-empty', () => {
    for (const ex of EXERCISE_LIBRARY) {
      expect(ex.exercise_id).toBeTruthy()
    }
  })

  it('exercise_id is unique across the whole catalog (the historical identity key must never collide)', () => {
    const ids = EXERCISE_LIBRARY.map(ex => ex.exercise_id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('farmer_carry and suitcase_carry are load_duration (loaded, but tracked for time, not reps)', () => {
    expect(getExerciseById('farmer_carry')?.tracking_modality).toBe('load_duration')
    expect(getExerciseById('suitcase_carry')?.tracking_modality).toBe('load_duration')
  })

  it('representative exercises map to the expected modality', () => {
    expect(getExerciseById('barbell_bench_press')?.tracking_modality).toBe('load_reps')
    expect(getExerciseById('pushup')?.tracking_modality).toBe('reps_only')
    expect(getExerciseById('plank')?.tracking_modality).toBe('duration')
  })

  it('bodyweight-only movement patterns never carry load_reps (nobody should be asked to enter a fake "0 kg")', () => {
    // A conservative, narrow check — only exercises whose SOLE equipment
    // option is bodyweight (no dual-equipment ambiguity) must be reps_only
    // or duration, never load_reps.
    const pureBodyweight = EXERCISE_LIBRARY.filter(ex => ex.equipment.length === 1 && ex.equipment[0] === 'bodyweight')
    for (const ex of pureBodyweight) {
      expect(ex.tracking_modality, `${ex.exercise_id} is bodyweight-only but tracking_modality is load_reps`).not.toBe('load_reps')
    }
  })

  it('every steady-state/interval cardio exercise is tracked by duration, not reps', () => {
    const cardio = EXERCISE_LIBRARY.filter(ex => ex.movement_pattern === 'cardio')
    expect(cardio.length).toBeGreaterThan(0)
    for (const ex of cardio) {
      expect(ex.tracking_modality).toBe('duration')
    }
  })
})

// Phase 2E.1 Part 4 — Gym coverage additions. These guard the exact scenario
// the phase's worked example called out: a loaded variant must never
// silently inherit its bodyweight sibling's modality.
describe('Gym coverage additions (Phase 2E.1)', () => {
  it('weighted_pull_up and pull_up are distinct entries with different tracking_modality', () => {
    const weighted = getExerciseById('weighted_pull_up')
    const bodyweight = getExerciseById('pull_up')
    expect(weighted).toBeDefined()
    expect(bodyweight).toBeDefined()
    expect(weighted!.exercise_id).not.toBe(bodyweight!.exercise_id)
    expect(weighted!.tracking_modality).toBe('load_reps')
    expect(bodyweight!.tracking_modality).toBe('reps_only')
  })

  it('trap_bar_deadlift, box_jump, kettlebell_swing, and barbell_biceps_curl all resolve with a valid modality', () => {
    expect(getExerciseById('trap_bar_deadlift')?.tracking_modality).toBe('load_reps')
    expect(getExerciseById('box_jump')?.tracking_modality).toBe('reps_only')
    expect(getExerciseById('kettlebell_swing')?.tracking_modality).toBe('load_reps')
    expect(getExerciseById('barbell_biceps_curl')?.tracking_modality).toBe('load_reps')
  })
})

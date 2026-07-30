import { describe, it, expect } from 'vitest'
import { validateGymWorkoutPlan } from '@/lib/gym/generation'
import { GYM_WORKOUT_PLAN_SCHEMA, isGymWorkoutPlan, safeParseGymWorkoutPlan } from '@/lib/gym/planSchema'
import { getExerciseById } from '@/lib/individual/exerciseLibrary'

// Phase 2E.1 — tests the pure, network-free validation logic (schema +
// catalog-existence + canonical-name-overwrite) that sits between Gemini's
// raw JSON output and a saved plan. Same convention as the rest of this
// codebase: the actual Gemini-calling function (generateGymWorkoutPlan) is
// not unit tested (no test hits the network here, matching
// lib/individual/generation.ts, which has no test file of its own either) —
// everything that CAN be tested without a network call is.

function validPlan(overrides: Record<string, unknown> = {}) {
  return {
    format: 'gym_v1',
    plan_name: 'Power & Hypertrophy',
    overview: 'A strength-and-power focused block.',
    days: [
      {
        day: 'Monday',
        focus: 'Lower — Power',
        warmup: '5 min bike',
        exercises: [
          { exercise_id: 'barbell_bench_press', name: 'Wrong Name The Model Made Up', sets: 4, reps: '6', rest_seconds: 150, cue: 'Tuck elbows', muscle_group: 'Chest' },
          { exercise_id: 'plank', name: 'Plank', sets: 3, reps: '45 sec', rest_seconds: 60, cue: 'Brace core', muscle_group: 'Core' },
        ],
        cooldown: 'Stretch',
        notes: 'Notes',
      },
    ],
    weekly_notes: 'Two more sessions follow the same structure.',
    progression: 'Progressive overload weekly.',
    ...overrides,
  }
}

describe('GYM_WORKOUT_PLAN_SCHEMA — structural validation', () => {
  it('accepts a well-formed gym_v1 plan', () => {
    expect(GYM_WORKOUT_PLAN_SCHEMA.safeParse(validPlan()).success).toBe(true)
  })

  it('rejects a plan missing exercise_id (Part 5 — exercise_id is authoritative and required)', () => {
    const plan = validPlan()
    // @ts-expect-error - deliberately malformed for the test
    delete plan.days[0].exercises[0].exercise_id
    expect(GYM_WORKOUT_PLAN_SCHEMA.safeParse(plan).success).toBe(false)
  })

  it('rejects a plan without the gym_v1 format literal — a legacy-shaped payload is never silently accepted as canonical', () => {
    const { format, ...legacyShaped } = validPlan()
    expect(GYM_WORKOUT_PLAN_SCHEMA.safeParse(legacyShaped).success).toBe(false)
  })
})

describe('validateGymWorkoutPlan — catalog-aware validation (Part 7)', () => {
  it('passes a valid plan and resolves every exercise_id to a deterministic tracking_modality (Part 13 success condition)', () => {
    const result = validateGymWorkoutPlan(validPlan())
    expect(result.success).toBe(true)
    if (!result.success) return
    for (const day of result.data.days) {
      for (const ex of day.exercises) {
        const catalogEntry = getExerciseById(ex.exercise_id)
        expect(catalogEntry, `${ex.exercise_id} must resolve via the catalog`).toBeDefined()
        expect(catalogEntry!.tracking_modality).toBeTruthy()
      }
    }
  })

  it('overwrites the model-supplied name with the canonical catalog name (Part 10 defense in depth)', () => {
    const result = validateGymWorkoutPlan(validPlan())
    expect(result.success).toBe(true)
    if (!result.success) return
    const bench = result.data.days[0].exercises.find(e => e.exercise_id === 'barbell_bench_press')!
    expect(bench.name).toBe('Barbell Bench Press') // NOT "Wrong Name The Model Made Up"
  })

  it('rejects an invented exercise_id instead of silently accepting or name-matching it', () => {
    const plan = validPlan()
    plan.days[0].exercises.push({ exercise_id: 'invented_exercise_123', name: 'Mystery Move', sets: 3, reps: '10', rest_seconds: 60, cue: 'x', muscle_group: 'x' })
    const result = validateGymWorkoutPlan(plan)
    expect(result.success).toBe(false)
    if (result.success) return
    expect(String(result.error)).toContain('invented_exercise_123')
  })

  it('rejects a structurally invalid plan (missing required field) before ever reaching the catalog check', () => {
    const plan = validPlan()
    // @ts-expect-error - deliberately malformed for the test
    delete plan.plan_name
    const result = validateGymWorkoutPlan(plan)
    expect(result.success).toBe(false)
  })
})

describe('free-tier taster uses the same canonical validation as paid plans (Phase 2E.1.1 Part 1)', () => {
  // The taster fix (app/api/generate-plans/route.ts) works by passing
  // `preview: true` to generateGymWorkoutPlan, which only ever affects the
  // PROMPT (fewer days) — validateGymWorkoutPlan itself takes no preview
  // flag and has no awareness of it at all. This is the structural proof
  // that there is no separate, weaker-validated code path for free-tier Gym
  // plans: whatever comes back from a "preview" generation call is checked
  // by the exact same function, with the exact same catalog-existence rule,
  // as a full paid plan. A single day is enough to prove the rule — nothing
  // here depends on day count.
  const previewShapedPlan = (exerciseId: string) => ({
    format: 'gym_v1',
    plan_name: '3-Day Preview',
    overview: 'A free taster.',
    days: [
      { day: 'Monday', focus: 'Full Body', exercises: [{ exercise_id: exerciseId, name: 'placeholder', sets: 3, reps: '8-10', rest_seconds: 90, cue: 'x', muscle_group: 'x' }] },
    ],
  })

  it('accepts a valid single-day preview-shaped plan', () => {
    const result = validateGymWorkoutPlan(previewShapedPlan('barbell_bench_press'))
    expect(result.success).toBe(true)
  })

  it('rejects an invented exercise_id in a preview-shaped plan exactly like a full plan', () => {
    const result = validateGymWorkoutPlan(previewShapedPlan('invented_taster_exercise'))
    expect(result.success).toBe(false)
    if (result.success) return
    expect(String(result.error)).toContain('invented_taster_exercise')
  })
})

describe('validateGymWorkoutPlan — exercise-count floor (Phase 5 Part 4)', () => {
  it('rejects a day below the supplied minimum', () => {
    // validPlan() has 2 exercises on Monday.
    const result = validateGymWorkoutPlan(validPlan(), { min: 5, max: 7 })
    expect(result.success).toBe(false)
    if (result.success) return
    expect(String(result.error)).toContain('Monday')
  })

  it('passes when the day meets the minimum', () => {
    const plan = validPlan({
      days: [{
        day: 'Monday', focus: 'Full Body',
        exercises: [
          { exercise_id: 'back_squat', name: 'x', sets: 4, reps: '6', rest_seconds: 120, cue: 'x', muscle_group: 'Legs' },
          { exercise_id: 'barbell_bench_press', name: 'x', sets: 4, reps: '6', rest_seconds: 120, cue: 'x', muscle_group: 'Chest' },
          { exercise_id: 'barbell_row', name: 'x', sets: 4, reps: '6', rest_seconds: 90, cue: 'x', muscle_group: 'Back' },
          { exercise_id: 'barbell_ohp', name: 'x', sets: 3, reps: '8', rest_seconds: 90, cue: 'x', muscle_group: 'Shoulders' },
          { exercise_id: 'plank', name: 'x', sets: 3, reps: '45 sec', rest_seconds: 60, cue: 'x', muscle_group: 'Core' },
        ],
      }],
    })
    expect(validateGymWorkoutPlan(plan, { min: 5, max: 7 }).success).toBe(true)
  })

  it('skips the count check when no range is supplied (backward compatible)', () => {
    expect(validateGymWorkoutPlan(validPlan()).success).toBe(true)
  })
})

describe('validateGymWorkoutPlan — movement-pattern collapse guard (Phase 5 Part 5)', () => {
  it('rejects a day where an "upper" session accidentally becomes four chest exercises', () => {
    const plan = validPlan({
      days: [{
        day: 'Monday', focus: 'Upper',
        exercises: [
          { exercise_id: 'db_bench_press', name: 'x', sets: 3, reps: '8-10', rest_seconds: 90, cue: 'x', muscle_group: 'Chest' },
          { exercise_id: 'barbell_bench_press', name: 'x', sets: 3, reps: '8-10', rest_seconds: 90, cue: 'x', muscle_group: 'Chest' },
          { exercise_id: 'cable_chest_press', name: 'x', sets: 3, reps: '8-10', rest_seconds: 90, cue: 'x', muscle_group: 'Chest' },
          { exercise_id: 'db_chest_fly', name: 'x', sets: 3, reps: '8-10', rest_seconds: 90, cue: 'x', muscle_group: 'Chest' },
        ],
      }],
    })
    const result = validateGymWorkoutPlan(plan)
    expect(result.success).toBe(false)
    if (result.success) return
    expect(String(result.error)).toContain('movement pattern')
  })

  it('passes a genuinely balanced full-body day', () => {
    const plan = validPlan({
      days: [{
        day: 'Monday', focus: 'Full Body',
        exercises: [
          { exercise_id: 'back_squat', name: 'x', sets: 4, reps: '6', rest_seconds: 120, cue: 'x', muscle_group: 'Legs' },
          { exercise_id: 'barbell_bench_press', name: 'x', sets: 4, reps: '6', rest_seconds: 120, cue: 'x', muscle_group: 'Chest' },
          { exercise_id: 'barbell_row', name: 'x', sets: 4, reps: '8', rest_seconds: 90, cue: 'x', muscle_group: 'Back' },
          { exercise_id: 'plank', name: 'x', sets: 3, reps: '45 sec', rest_seconds: 60, cue: 'x', muscle_group: 'Core' },
        ],
      }],
    })
    expect(validateGymWorkoutPlan(plan).success).toBe(true)
  })
})

describe('legacy Gym plan compatibility (Part 9 — do not touch, must remain readable)', () => {
  const legacyPlan = JSON.stringify({
    plan_name: 'Old Plan',
    overview: 'Old overview',
    days: [
      { day: 'Monday', focus: 'Full Body', exercises: [{ name: 'Trap-bar Deadlift', sets: 4, reps: '5', rest: '150s', cue: 'x', muscle_group: 'Posterior chain' }] },
    ],
  })

  it('is not mistaken for a canonical gym_v1 plan', () => {
    expect(isGymWorkoutPlan(JSON.parse(legacyPlan))).toBe(false)
  })

  it('safeParseGymWorkoutPlan returns null for a legacy plan rather than throwing or coercing it', () => {
    expect(safeParseGymWorkoutPlan(legacyPlan)).toBeNull()
  })

  it('legacy plan JSON itself still parses as plain JSON (WorkoutTab\'s own fallback path)', () => {
    expect(() => JSON.parse(legacyPlan)).not.toThrow()
    const parsed = JSON.parse(legacyPlan)
    expect(parsed.days[0].exercises[0].name).toBe('Trap-bar Deadlift')
  })
})

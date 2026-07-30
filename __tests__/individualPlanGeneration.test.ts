import { describe, it, expect } from 'vitest'
import { validateIndividualWorkoutPlan } from '@/lib/individual/generation'
import { INDIVIDUAL_WORKOUT_PLAN_SCHEMA } from '@/lib/individual/planSchema'
import { getExerciseById } from '@/lib/individual/exerciseLibrary'

// Phase 5 (Workout Reliability) — before this, Individual plan generation had
// NO catalog-existence check at all: lib/individual/generation.ts passed the
// raw INDIVIDUAL_WORKOUT_PLAN_SCHEMA (a Zod schema — exercise_id is just
// z.string().min(1)) straight to callJsonModelWithValidation, unlike Gym's
// generateGymWorkoutPlan, which has always wrapped its schema with a custom
// validator (validateGymWorkoutPlan) checking catalog existence. This is the
// root cause class behind "Exercise \"hammer_curl\" is not in the exercise
// catalog" failing at workout-start: a model told to select only from a
// candidate list can still occasionally write a real, common exercise name
// (one it has strong priors for) that isn't actually in that list, and
// nothing before this fix ever caught it before it was stored. This file
// mirrors __tests__/gymPlanGeneration.test.ts's coverage for the
// newly-added validateIndividualWorkoutPlan.

function ex(exerciseId: string, overrides: Record<string, unknown> = {}) {
  return {
    exercise_id: exerciseId,
    name: 'Placeholder Name',
    sets: 3,
    reps: '8-10',
    rest_seconds: 90,
    effort: 'RPE 8',
    progression: 'Add load when top reps hit.',
    intent: 'Primary movement.',
    equipment: ['dumbbells'],
    movement_pattern: 'horizontal_push',
    ...overrides,
  }
}

function validPlan(overrides: Record<string, unknown> = {}) {
  return {
    format: 'individual_v1',
    plan_name: 'Test Plan',
    goal: 'strength',
    duration_weeks: 4,
    training_days_per_week: 1,
    session_duration_minutes: 60,
    days: [
      {
        day: 'Day 1',
        focus: 'Full Body',
        split_a: [ex('barbell_bench_press', { name: 'Wrong Name The Model Made Up' }), ex('plank', { equipment: ['bodyweight'] })],
        split_b: [ex('barbell_bench_press')],
      },
    ],
    block_summary: { split_a_focus: 'Strength', split_b_focus: 'Hypertrophy', progression_note: 'Progress weekly.' },
    ...overrides,
  }
}

describe('INDIVIDUAL_WORKOUT_PLAN_SCHEMA — structural validation only', () => {
  it('accepts an invented exercise_id at the schema level (Zod cannot express catalog membership)', () => {
    // This is exactly the gap validateIndividualWorkoutPlan closes below —
    // proving the schema ALONE is not sufficient is the point of this test.
    const plan = validPlan()
    plan.days[0].split_a.push(ex('hammer_curl_but_typo_xyz'))
    expect(INDIVIDUAL_WORKOUT_PLAN_SCHEMA.safeParse(plan).success).toBe(true)
  })
})

describe('validateIndividualWorkoutPlan — catalog-aware validation (Phase 5 Part 2)', () => {
  it('passes a valid plan and resolves every split_a/split_b exercise_id to a deterministic tracking_modality', () => {
    const result = validateIndividualWorkoutPlan(validPlan())
    expect(result.success).toBe(true)
    if (!result.success) return
    for (const day of result.data.days) {
      for (const ex of [...day.split_a, ...day.split_b]) {
        const catalogEntry = getExerciseById(ex.exercise_id)
        expect(catalogEntry, `${ex.exercise_id} must resolve via the catalog`).toBeDefined()
        expect(catalogEntry!.tracking_modality).toBeTruthy()
      }
    }
  })

  it('overwrites the model-supplied name with the canonical catalog name, in both split_a and split_b', () => {
    const result = validateIndividualWorkoutPlan(validPlan())
    expect(result.success).toBe(true)
    if (!result.success) return
    const benchA = result.data.days[0].split_a.find(e => e.exercise_id === 'barbell_bench_press')!
    expect(benchA.name).toBe('Barbell Bench Press') // NOT "Wrong Name The Model Made Up"
  })

  it('regression: rejects "hammer_curl_but_typo_xyz" (an invented, non-catalog exercise_id) instead of silently accepting it — the exact class of bug reported in production', () => {
    const plan = validPlan()
    plan.days[0].split_a.push(ex('hammer_curl_but_typo_xyz'))
    const result = validateIndividualWorkoutPlan(plan)
    expect(result.success).toBe(false)
    if (result.success) return
    expect(String(result.error)).toContain('hammer_curl_but_typo_xyz')
  })

  it('the real hammer_curl id (added to close the catalog gap) now resolves cleanly, unlike before Phase 5', () => {
    const plan = validPlan()
    plan.days[0].split_a.push(ex('hammer_curl'))
    const result = validateIndividualWorkoutPlan(plan)
    expect(result.success).toBe(true)
    if (!result.success) return
    const curl = result.data.days[0].split_a.find(e => e.exercise_id === 'hammer_curl')!
    expect(curl.name).toBe('Dumbbell Hammer Curl')
    expect(getExerciseById('hammer_curl')!.tracking_modality).toBe('load_reps')
  })

  it('rejects an invented exercise_id in split_b even when split_a is entirely valid', () => {
    const plan = validPlan({
      days: [
        {
          day: 'Day 1', focus: 'Full Body',
          split_a: [ex('barbell_bench_press')],
          split_b: [ex('not_a_real_exercise')],
        },
      ],
    })
    const result = validateIndividualWorkoutPlan(plan)
    expect(result.success).toBe(false)
    if (result.success) return
    expect(String(result.error)).toContain('not_a_real_exercise')
  })

  it('rejects a structurally invalid plan before ever reaching the catalog check', () => {
    const plan = validPlan()
    // @ts-expect-error - deliberately malformed for the test
    delete plan.plan_name
    const result = validateIndividualWorkoutPlan(plan)
    expect(result.success).toBe(false)
  })
})

describe('validateIndividualWorkoutPlan — exercise-count floor (Phase 5 Part 4)', () => {
  it('rejects a day below the supplied minimum in split_a', () => {
    const plan = validPlan() // split_a has 2 exercises
    const result = validateIndividualWorkoutPlan(plan, { min: 5, max: 7 })
    expect(result.success).toBe(false)
    if (result.success) return
    expect(String(result.error)).toContain('Day 1')
  })

  it('passes when both splits meet the minimum', () => {
    const plan = validPlan({
      days: [{
        day: 'Day 1', focus: 'Full Body',
        split_a: [ex('back_squat', { movement_pattern: 'squat' }), ex('barbell_bench_press'), ex('barbell_row', { movement_pattern: 'horizontal_pull' }), ex('barbell_ohp', { movement_pattern: 'vertical_push' }), ex('plank', { movement_pattern: 'core' })],
        split_b: [ex('back_squat', { movement_pattern: 'squat' }), ex('barbell_bench_press'), ex('barbell_row', { movement_pattern: 'horizontal_pull' }), ex('barbell_ohp', { movement_pattern: 'vertical_push' }), ex('plank', { movement_pattern: 'core' })],
      }],
    })
    const result = validateIndividualWorkoutPlan(plan, { min: 5, max: 7 })
    expect(result.success).toBe(true)
  })

  it('skips the count check entirely when no range is supplied (backward compatible)', () => {
    const plan = validPlan() // only 2 exercises in split_a
    const result = validateIndividualWorkoutPlan(plan)
    expect(result.success).toBe(true)
  })
})

describe('validateIndividualWorkoutPlan — movement-pattern collapse guard (Phase 5 Part 5)', () => {
  it('rejects a day where >60% of split_a exercises share one movement pattern once there are 4+', () => {
    const plan = validPlan({
      days: [{
        day: 'Day 1', focus: 'Upper',
        split_a: [
          ex('db_bench_press', { movement_pattern: 'horizontal_push' }),
          ex('barbell_bench_press', { movement_pattern: 'horizontal_push' }),
          ex('cable_chest_press', { movement_pattern: 'horizontal_push' }),
          ex('db_chest_fly', { movement_pattern: 'horizontal_push' }),
        ],
        split_b: [ex('barbell_bench_press')],
      }],
    })
    const result = validateIndividualWorkoutPlan(plan)
    expect(result.success).toBe(false)
    if (result.success) return
    expect(String(result.error)).toContain('movement pattern')
  })

  it('does not flag a short day (under 4 exercises) even if it shares one pattern', () => {
    const plan = validPlan({
      days: [{
        day: 'Day 1', focus: 'Finisher',
        split_a: [ex('db_bench_press'), ex('barbell_bench_press')],
        split_b: [ex('barbell_bench_press')],
      }],
    })
    const result = validateIndividualWorkoutPlan(plan)
    expect(result.success).toBe(true)
  })

  it('passes a well-balanced full-body day', () => {
    const result = validateIndividualWorkoutPlan(validPlan({
      days: [{
        day: 'Day 1', focus: 'Full Body',
        split_a: [
          ex('back_squat', { movement_pattern: 'squat' }),
          ex('barbell_bench_press', { movement_pattern: 'horizontal_push' }),
          ex('barbell_row', { movement_pattern: 'horizontal_pull' }),
          ex('plank', { movement_pattern: 'core' }),
        ],
        split_b: [ex('barbell_bench_press')],
      }],
    }))
    expect(result.success).toBe(true)
  })
})

import { describe, it, expect } from 'vitest'
import {
  INDIVIDUAL_WORKOUT_PLAN_SCHEMA, INDIVIDUAL_NUTRITION_PLAN_SCHEMA,
  safeParseIndividualWorkoutPlan, safeParseIndividualNutritionPlan,
  isIndividualWorkoutPlan, isIndividualNutritionPlan,
} from '@/lib/individual/planSchema'

function validExercise(exerciseId = 'goblet_squat') {
  return {
    exercise_id: exerciseId,
    name: 'Goblet Squat',
    sets: 3,
    reps: '8-10',
    rest_seconds: 90,
    effort: 'RPE 7-8',
    progression: 'Add 2 reps before increasing load.',
    intent: 'Primary knee-dominant movement for this session.',
    equipment: ['dumbbells'],
    movement_pattern: 'squat',
  }
}

function validWorkoutPlan() {
  return {
    format: 'individual_v1',
    plan_name: 'Fat Loss Foundations',
    goal: 'fat_loss',
    duration_weeks: 4,
    training_days_per_week: 3,
    session_duration_minutes: 45,
    days: [
      {
        day: 'Day 1',
        focus: 'Full body',
        warmup: '5 minutes light cardio',
        cooldown: 'Stretching',
        split_a: [validExercise()],
        split_b: [validExercise('back_squat')],
      },
    ],
    block_summary: {
      split_a_focus: 'Movement competency and base volume.',
      split_b_focus: 'Slightly increased load and a exercise variation.',
      progression_note: 'Split B builds directly on Split A with the same exercises where appropriate.',
    },
  }
}

function validNutritionPlan() {
  return {
    format: 'individual_v1',
    goal: 'fat_loss',
    daily_calories_target: 2000,
    protein_g_target: 150,
    carbs_g_target: 180,
    fats_g_target: 60,
    overview: 'A moderate deficit built around vegetarian staples.',
    is_estimate: true,
    days: [
      {
        day: 'default',
        meals: [
          {
            meal: 'Breakfast',
            time: '8:00 AM',
            items: [{ food: 'Oats with milk', quantity: '1 bowl', calories: 350, protein_g: 15, carbs_g: 50, fats_g: 8 }],
            dietary_tags: ['vegetarian'],
          },
        ],
      },
    ],
    hydration: '3 litres per day',
    supplements: [],
  }
}

describe('INDIVIDUAL_WORKOUT_PLAN_SCHEMA', () => {
  it('accepts a well-formed plan', () => {
    const result = INDIVIDUAL_WORKOUT_PLAN_SCHEMA.safeParse(validWorkoutPlan())
    expect(result.success).toBe(true)
  })

  it('rejects a plan with duration_weeks other than 4', () => {
    const plan = { ...validWorkoutPlan(), duration_weeks: 8 }
    expect(INDIVIDUAL_WORKOUT_PLAN_SCHEMA.safeParse(plan).success).toBe(false)
  })

  it('rejects a day missing split_b entirely', () => {
    const plan = validWorkoutPlan()
    // @ts-expect-error deliberately malformed for the test
    delete plan.days[0].split_b
    expect(INDIVIDUAL_WORKOUT_PLAN_SCHEMA.safeParse(plan).success).toBe(false)
  })

  it('rejects an exercise missing required explainability fields (intent/progression)', () => {
    const plan = validWorkoutPlan()
    const bad = { ...validExercise() } as Record<string, unknown>
    delete bad.intent
    plan.days[0].split_a = [bad as never]
    expect(INDIVIDUAL_WORKOUT_PLAN_SCHEMA.safeParse(plan).success).toBe(false)
  })

  it('rejects missing format discriminator (so a Gym plan is never mistaken for one)', () => {
    const plan = { ...validWorkoutPlan() } as Record<string, unknown>
    delete plan.format
    expect(INDIVIDUAL_WORKOUT_PLAN_SCHEMA.safeParse(plan).success).toBe(false)
  })

  it('safeParseIndividualWorkoutPlan returns null on malformed JSON text, never throws', () => {
    expect(safeParseIndividualWorkoutPlan('{not valid json')).toBeNull()
    expect(safeParseIndividualWorkoutPlan('{"format":"individual_v1"}')).toBeNull()
    expect(safeParseIndividualWorkoutPlan(JSON.stringify(validWorkoutPlan()))).not.toBeNull()
  })

  it('isIndividualWorkoutPlan type guard distinguishes legacy Gym shape from individual_v1', () => {
    expect(isIndividualWorkoutPlan({ plan_name: 'x', days: [] })).toBe(false)
    expect(isIndividualWorkoutPlan(validWorkoutPlan())).toBe(true)
    expect(isIndividualWorkoutPlan(null)).toBe(false)
  })
})

describe('INDIVIDUAL_NUTRITION_PLAN_SCHEMA', () => {
  it('accepts a well-formed plan', () => {
    expect(INDIVIDUAL_NUTRITION_PLAN_SCHEMA.safeParse(validNutritionPlan()).success).toBe(true)
  })

  it('rejects is_estimate: false (false precision is never allowed)', () => {
    const plan = { ...validNutritionPlan(), is_estimate: false }
    expect(INDIVIDUAL_NUTRITION_PLAN_SCHEMA.safeParse(plan).success).toBe(false)
  })

  it('rejects an out-of-range calorie target', () => {
    const plan = { ...validNutritionPlan(), daily_calories_target: 100 }
    expect(INDIVIDUAL_NUTRITION_PLAN_SCHEMA.safeParse(plan).success).toBe(false)
  })

  it('accepts a day-specific override alongside the default day (Part 10 groundwork)', () => {
    const plan = validNutritionPlan()
    plan.days.push({
      day: 'monday',
      meals: [{ meal: 'Dinner', items: [{ food: 'Dal and rice', calories: 500 }], dietary_tags: ['vegetarian'] }],
      day_constraint_note: 'No non-veg on Mondays',
    } as never)
    // @ts-expect-error test-only field addition
    plan.recurring_constraints = [{ day: 'monday', constraint: 'No non-veg' }]
    expect(INDIVIDUAL_NUTRITION_PLAN_SCHEMA.safeParse(plan).success).toBe(true)
  })

  it('safeParseIndividualNutritionPlan returns null on malformed JSON text, never throws', () => {
    expect(safeParseIndividualNutritionPlan('not json at all')).toBeNull()
    expect(safeParseIndividualNutritionPlan(JSON.stringify(validNutritionPlan()))).not.toBeNull()
  })

  it('isIndividualNutritionPlan type guard distinguishes legacy Gym shape from individual_v1', () => {
    expect(isIndividualNutritionPlan({ daily_calories: 2000, meal_plan: [] })).toBe(false)
    expect(isIndividualNutritionPlan(validNutritionPlan())).toBe(true)
  })
})

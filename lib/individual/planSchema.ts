import { z } from 'zod'

// Vytal Individual — validated plan schemas (Phase 3, Part 6 & 11).
//
// `format: 'individual_v1'` is the discriminator that makes this schema
// coexist safely with the Gym product's plan JSON in the exact same
// `plans.workout_plan` / `plans.nutrition_plan` text columns — no DB schema
// change, no migration risk to the Gym product. Rendering code checks this
// field before deciding which parser/component to use (see
// components/individual-app/WorkoutBlockView.tsx and NutritionPlanView.tsx);
// anything without it (every existing Gym plan, and every pre-Phase-3
// Individual plan) falls back to the original WorkoutTab/NutritionTab
// exactly as before.
//
// "Malformed AI output should not silently become the user's active plan"
// (Phase 3 Part 6): generate-plans validates the model's JSON against these
// schemas before it is ever saved — see lib/individual/generation.ts.

export const EXERCISE_PRESCRIPTION_SCHEMA = z.object({
  exercise_id: z.string().min(1),
  name: z.string().min(1),
  sets: z.number().int().min(1).max(10),
  reps: z.string().min(1).max(30),
  rest_seconds: z.number().int().min(0).max(600),
  effort: z.string().min(1).max(60),
  progression: z.string().min(1).max(400),
  intent: z.string().min(1).max(400),
  equipment: z.array(z.string()).max(10),
  movement_pattern: z.string().min(1).max(40),
})
export type IndividualExercisePrescription = z.infer<typeof EXERCISE_PRESCRIPTION_SCHEMA>

export const TRAINING_DAY_SCHEMA = z.object({
  day: z.string().min(1).max(30),
  focus: z.string().min(1).max(200),
  warmup: z.string().max(400).optional(),
  cooldown: z.string().max(400).optional(),
  split_a: z.array(EXERCISE_PRESCRIPTION_SCHEMA).min(1).max(12),
  split_b: z.array(EXERCISE_PRESCRIPTION_SCHEMA).min(1).max(12),
})
export type IndividualTrainingDay = z.infer<typeof TRAINING_DAY_SCHEMA>

export const INDIVIDUAL_WORKOUT_PLAN_SCHEMA = z.object({
  format: z.literal('individual_v1'),
  plan_name: z.string().min(1).max(120),
  goal: z.string().min(1).max(120),
  duration_weeks: z.literal(4),
  training_days_per_week: z.number().int().min(1).max(7),
  session_duration_minutes: z.number().int().min(15).max(180),
  days: z.array(TRAINING_DAY_SCHEMA).min(1).max(7),
  block_summary: z.object({
    split_a_focus: z.string().min(1).max(300),
    split_b_focus: z.string().min(1).max(300),
    progression_note: z.string().min(1).max(500),
  }),
})
export type IndividualWorkoutPlan = z.infer<typeof INDIVIDUAL_WORKOUT_PLAN_SCHEMA>

export const MEAL_ITEM_SCHEMA = z.object({
  food: z.string().min(1).max(120),
  quantity: z.string().max(60).optional(),
  calories: z.number().min(0).max(5000).optional(),
  protein_g: z.number().min(0).max(500).optional(),
  carbs_g: z.number().min(0).max(1000).optional(),
  fats_g: z.number().min(0).max(500).optional(),
  approx_cost: z.string().max(40).optional(),
})
export type IndividualMealItem = z.infer<typeof MEAL_ITEM_SCHEMA>

export const MEAL_SCHEMA = z.object({
  meal: z.string().min(1).max(60),
  time: z.string().max(30).optional(),
  items: z.array(MEAL_ITEM_SCHEMA).min(1).max(15),
  alternatives: z.array(z.array(MEAL_ITEM_SCHEMA).min(1).max(15)).max(3).optional(),
  dietary_tags: z.array(z.string().max(40)).max(10),
})
export type IndividualMeal = z.infer<typeof MEAL_SCHEMA>

// Day-specific structure exists from V1 so Phase 4's conversational editing
// ("I don't eat non-veg on Mondays") can target one day's `meals`/
// `day_constraint_note` without restructuring the plan (Phase 3, Part 10).
// V1 generation always produces a single 'default' day (every day the same)
// unless the user already stated a recurring constraint in onboarding, in
// which case a day-specific override is included.
export const DAY_NUTRITION_SCHEMA = z.object({
  day: z.enum(['default', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']),
  meals: z.array(MEAL_SCHEMA).min(1).max(8),
  day_constraint_note: z.string().max(200).optional(),
})
export type IndividualDayNutrition = z.infer<typeof DAY_NUTRITION_SCHEMA>

export const INDIVIDUAL_NUTRITION_PLAN_SCHEMA = z.object({
  format: z.literal('individual_v1'),
  goal: z.string().min(1).max(120),
  daily_calories_target: z.number().min(800).max(6000),
  protein_g_target: z.number().min(0).max(500),
  carbs_g_target: z.number().min(0).max(1000),
  fats_g_target: z.number().min(0).max(500),
  overview: z.string().min(1).max(1000),
  is_estimate: z.literal(true),
  days: z.array(DAY_NUTRITION_SCHEMA).min(1).max(8),
  recurring_constraints: z.array(z.object({
    day: z.enum(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']),
    constraint: z.string().min(1).max(200),
  })).max(7).optional(),
  hydration: z.string().max(200).optional(),
  supplements: z.array(z.string().max(200)).max(10).optional(),
})
export type IndividualNutritionPlan = z.infer<typeof INDIVIDUAL_NUTRITION_PLAN_SCHEMA>

/** Type guard used by rendering code to pick the Phase-3 UI vs. the legacy fallback. */
export function isIndividualWorkoutPlan(raw: unknown): raw is IndividualWorkoutPlan {
  return !!raw && typeof raw === 'object' && (raw as { format?: unknown }).format === 'individual_v1'
}
export function isIndividualNutritionPlan(raw: unknown): raw is IndividualNutritionPlan {
  return !!raw && typeof raw === 'object' && (raw as { format?: unknown }).format === 'individual_v1'
}

export function safeParseIndividualWorkoutPlan(jsonText: string): IndividualWorkoutPlan | null {
  try {
    const raw = JSON.parse(jsonText)
    const result = INDIVIDUAL_WORKOUT_PLAN_SCHEMA.safeParse(raw)
    return result.success ? result.data : null
  } catch {
    return null
  }
}

export function safeParseIndividualNutritionPlan(jsonText: string): IndividualNutritionPlan | null {
  try {
    const raw = JSON.parse(jsonText)
    const result = INDIVIDUAL_NUTRITION_PLAN_SCHEMA.safeParse(raw)
    return result.success ? result.data : null
  } catch {
    return null
  }
}

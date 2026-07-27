import { z } from 'zod'

// Vytal Gym — validated workout plan schema (Phase 2E.1). Mirrors the shape
// and role of lib/individual/planSchema.ts: `format: 'gym_v1'` is the
// discriminator that lets this coexist in the exact same `plans.workout_plan`
// text column as legacy free-text Gym plans (no exercise_id) and Individual's
// `individual_v1` plans, with zero DB schema change. Anything without this
// field — every plan generated before Phase 2E.1 — is untouched and keeps
// rendering through the original free-text path (see components/member/
// WorkoutTab.tsx). No bulk migration, no fuzzy matching of old plans.
//
// The exercise prescription intentionally mirrors Individual's shape
// (exercise_id authoritative, `reps` a single freeform descriptor string
// covering both rep-based AND time-based exercises, e.g. "8-10" or "45 sec"
// — see lib/individual/planSchema.ts's EXERCISE_PRESCRIPTION_SCHEMA for the
// precedent) rather than inventing a second, stricter reps/duration-split
// contract. tracking_modality is deliberately NOT part of this schema — it
// is never AI-supplied, exactly like Individual: it is resolved once,
// authoritatively, from exercise_id via the canonical catalog
// (lib/individual/exerciseLibrary.ts) at workout-start snapshot time (Phase
// 2E.1 Part 13's success condition for restarting Phase 2E).
//
// `cue`/`muscle_group` (not present in Individual's schema) are kept because
// they are Gym's existing, already-rendered display fields (components/
// member/WorkoutTab.tsx) — dropping them would regress the visible plan.

export const GYM_EXERCISE_PRESCRIPTION_SCHEMA = z.object({
  // Authoritative — must resolve via lib/individual/exerciseLibrary.ts's
  // getExerciseById. Never trusted merely because it parses; see
  // lib/gym/generation.ts's validateGymWorkoutPlan for the catalog-existence
  // check a Zod schema alone cannot express.
  exercise_id: z.string().min(1).max(60),
  // Display only. Overwritten server-side from the catalog's canonical name
  // after exercise_id is validated (lib/gym/generation.ts) — never trusted
  // as the source of truth, so model drift here can never mislabel an
  // exercise the member logs against.
  name: z.string().min(1).max(120),
  sets: z.number().int().min(1).max(10),
  // Freeform prescription descriptor — "8-10" for a rep-based exercise, "45
  // sec" for a time-based one. Matches Individual's convention exactly
  // (never split into typed reps/duration fields at the prescription level;
  // the ACTUAL performed values are captured separately at logging time).
  reps: z.string().min(1).max(30),
  rest_seconds: z.number().int().min(0).max(600),
  cue: z.string().min(1).max(300),
  muscle_group: z.string().min(1).max(60),
})
export type GymExercisePrescription = z.infer<typeof GYM_EXERCISE_PRESCRIPTION_SCHEMA>

export const GYM_TRAINING_DAY_SCHEMA = z.object({
  day: z.string().min(1).max(30),
  focus: z.string().min(1).max(200),
  warmup: z.string().max(400).optional(),
  cooldown: z.string().max(400).optional(),
  exercises: z.array(GYM_EXERCISE_PRESCRIPTION_SCHEMA).min(1).max(12),
  notes: z.string().max(400).optional(),
})
export type GymTrainingDay = z.infer<typeof GYM_TRAINING_DAY_SCHEMA>

export const GYM_WORKOUT_PLAN_SCHEMA = z.object({
  format: z.literal('gym_v1'),
  plan_name: z.string().min(1).max(120),
  overview: z.string().min(1).max(600),
  days: z.array(GYM_TRAINING_DAY_SCHEMA).min(1).max(7),
  weekly_notes: z.string().max(500).optional(),
  progression: z.string().max(500).optional(),
})
export type GymWorkoutPlan = z.infer<typeof GYM_WORKOUT_PLAN_SCHEMA>

/** Type guard used by rendering code to distinguish a canonical-ID plan from
 *  a legacy free-text one. Same idiom as isIndividualWorkoutPlan. */
export function isGymWorkoutPlan(raw: unknown): raw is GymWorkoutPlan {
  return !!raw && typeof raw === 'object' && (raw as { format?: unknown }).format === 'gym_v1'
}

export function safeParseGymWorkoutPlan(jsonText: string): GymWorkoutPlan | null {
  try {
    const raw = JSON.parse(jsonText)
    const result = GYM_WORKOUT_PLAN_SCHEMA.safeParse(raw)
    return result.success ? result.data : null
  } catch {
    return null
  }
}

// Phase 3C Part 11 — Gym's nutrition plan has never had a schema at all
// (unlike the workout plan above): lib/gemini.ts's generateNutritionPlan has
// always produced this consistent, if previously unvalidated, JSON shape.
// Every field stays optional/lenient — this schema exists so VYRA can read
// structured macros/meals instead of a truncated raw-text excerpt, NOT to
// reject anything that doesn't perfectly match. A parse failure (a legacy
// plan, or genuinely free text) is meant to be handled by the caller falling
// back to the existing raw-excerpt behavior, never treated as an error.
export const GYM_NUTRITION_MEAL_SCHEMA = z.object({
  meal: z.string().min(1).max(60),
  time: z.string().max(30).optional(),
  calories: z.number().optional(),
  protein_g: z.number().optional(),
  carbs_g: z.number().optional(),
  fats_g: z.number().optional(),
  foods: z.array(z.string()).optional(),
  description: z.string().max(500).optional(),
})
export type GymNutritionMeal = z.infer<typeof GYM_NUTRITION_MEAL_SCHEMA>

export const GYM_NUTRITION_PLAN_SCHEMA = z.object({
  daily_calories: z.number().optional(),
  protein_g: z.number().optional(),
  carbs_g: z.number().optional(),
  fats_g: z.number().optional(),
  overview: z.string().max(1000).optional(),
  meal_plan: z.array(GYM_NUTRITION_MEAL_SCHEMA).optional(),
  foods_to_eat: z.array(z.string()).optional(),
  foods_to_avoid: z.array(z.string()).optional(),
  hydration: z.string().max(300).optional(),
  supplements: z.array(z.string()).optional(),
  notes: z.string().max(1000).optional(),
})
export type GymNutritionPlan = z.infer<typeof GYM_NUTRITION_PLAN_SCHEMA>

export function safeParseGymNutritionPlan(jsonText: string): GymNutritionPlan | null {
  try {
    const raw = JSON.parse(jsonText)
    const result = GYM_NUTRITION_PLAN_SCHEMA.safeParse(raw)
    return result.success ? result.data : null
  } catch {
    return null
  }
}

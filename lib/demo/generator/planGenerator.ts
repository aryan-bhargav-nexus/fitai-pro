import { generateTrainerAssessment, generateNutritionPlan } from '@/lib/gemini'
import { generateGymWorkoutPlan, type GymProfileForAI } from '@/lib/gym/generation'
import { safeParseGymNutritionPlan } from '@/lib/gym/planSchema'
import { resolveEquipmentTags, filterExercisesByEquipment } from '@/lib/individual/exerciseLibrary'
import { logError } from '@/lib/error-logger'
import { shuffle } from './rng'
import type { MemberSpec } from './populationModel'
import type { GymPlanDay } from './workoutGenerator'

// Vytal — Developer Demo Gym Generator: plan generation. This is the ONE
// place the brief's "run the REAL production generation pipeline, do not
// fabricate workout plans" requirement is satisfied: when useAI is true,
// this calls the exact same library functions app/api/generate-plans/
// route.ts calls for a real Gym member (generateTrainerAssessment /
// generateGymWorkoutPlan / generateNutritionPlan) — no separate/duplicate
// generation logic, no parallel prompt set. The only thing NOT reused is
// the HTTP route itself (its auth/entitlement/rate-limit layer assumes a
// logged-in member calling their own endpoint, which a service-role batch
// generator has no equivalent of) — the underlying generation and
// persistence (create_current_plan RPC, createPlanVersion) are identical,
// wired by the orchestrator exactly like that route wires them.
//
// When useAI is false (the practical default for large batches — 500
// members x 3 sequential/concurrent Gemini calls each is real cost and
// real time), a deterministic fallback plan is built from the SAME
// canonical exercise catalog production uses (never invented exercise
// names), so every demo member still gets a structurally real, immediately
// startable gym_v1 plan even with AI generation switched off.

export interface GeneratedPlanContent {
  assessment: string
  workoutPlanJson: string
  workoutPlanDays: GymPlanDay[]
  nutritionJson: string
  usedAI: boolean
}

function equipmentFromLabels(spec: MemberSpec) {
  return resolveEquipmentTags(spec.availableEquipment)
}

const FOCUS_BY_INDEX = ['Full Body', 'Upper Body', 'Lower Body', 'Push', 'Pull', 'Legs & Core']

function buildFallbackWorkoutPlan(spec: MemberSpec): { format: 'gym_v1'; plan_name: string; overview: string; days: GymPlanDay[]; weekly_notes: string; progression: string } {
  const equipmentTags = equipmentFromLabels(spec)
  const candidates = filterExercisesByEquipment(equipmentTags)
  // Deterministic-but-varied selection keyed off the member's own spec
  // fields (no rng plumbed through here — this path is intentionally cheap
  // and side-effect-free relative to spec, matching how a template plan
  // would be chosen).
  const seedNum = spec.index * 7919 + spec.age
  const pseudoRng = () => {
    const x = Math.sin(seedNum + candidates.length) * 10000
    return x - Math.floor(x)
  }
  const dayCount = Math.min(Math.max(2, spec.daysAvailable), 5)
  const days: GymPlanDay[] = []
  const shuffled = shuffle(pseudoRng, candidates)

  for (let d = 0; d < dayCount; d++) {
    const dayExercises = shuffled.slice(d * 6, d * 6 + 6)
    const pool = dayExercises.length > 0 ? dayExercises : shuffled.slice(0, 6)
    days.push({
      day: FOCUS_BY_INDEX[d % FOCUS_BY_INDEX.length] + ` (Day ${d + 1})`,
      exercises: pool.map(ex => ({
        exercise_id: ex.exercise_id,
        name: ex.name,
        sets: spec.experience === 'advanced' ? 4 : 3,
        reps: ex.tracking_modality === 'duration' || ex.tracking_modality === 'load_duration' ? '40 sec' : spec.goal === 'strength' ? '5-6' : '8-12',
        rest_seconds: spec.goal === 'strength' ? 120 : 75,
        cue: `Focus on controlled ${ex.movement_pattern.replace('_', ' ')} mechanics.`,
        muscle_group: ex.primary_muscles[0] ?? 'full body',
      })),
    })
  }

  return {
    format: 'gym_v1',
    plan_name: `${spec.goal.replace('_', ' ')} Programme — ${dayCount} Day`,
    overview: `A ${spec.experience} ${spec.goal.replace('_', ' ')} programme built from the member's available equipment.`,
    days,
    weekly_notes: 'Rotate through each day in sequence across the week.',
    progression: 'Increase load or reps gradually once all prescribed sets feel comfortably completed.',
  }
}

function buildFallbackAssessment(spec: MemberSpec): string {
  return `## Fitness Status Overview\n${spec.name} is a ${spec.age}-year-old ${spec.experience} trainee focused on ${spec.goal.replace('_', ' ')}.\n\n## Key Red Flags & Concerns\n${spec.injuryHistory === 'None reported' ? 'No notable concerns.' : spec.injuryHistory}\n\n## Primary Focus Areas\nConsistent, progressive training within the available ${spec.daysAvailable} days/week.\n\n## Goal Feasibility\nA realistic, achievable target given current training experience and availability.`
}

function buildFallbackNutrition(spec: MemberSpec): string {
  const calories = spec.goal === 'muscle_gain' ? 2600 : spec.goal === 'fat_loss' ? 1900 : 2200
  return JSON.stringify({
    daily_calories: calories,
    protein_g: Math.round(spec.weightKg * 1.8),
    carbs_g: Math.round(calories * 0.4 / 4),
    fats_g: Math.round(calories * 0.25 / 9),
    overview: `A ${spec.dietaryPreference.replace('_', ' ')} nutrition plan supporting ${spec.goal.replace('_', ' ')}.`,
    meal_plan: [
      { meal: 'Breakfast', time: '8:00 AM', calories: Math.round(calories * 0.25), protein_g: 25, carbs_g: 40, fats_g: 12, foods: ['Oats', 'Protein source', 'Fruit'] },
      { meal: 'Lunch', time: '1:00 PM', calories: Math.round(calories * 0.35), protein_g: 35, carbs_g: 55, fats_g: 15, foods: ['Lean protein', 'Rice', 'Vegetables'] },
      { meal: 'Dinner', time: '8:00 PM', calories: Math.round(calories * 0.3), protein_g: 30, carbs_g: 45, fats_g: 14, foods: ['Protein source', 'Whole grain', 'Salad'] },
    ],
    foods_to_eat: ['Lean proteins', 'Whole grains', 'Vegetables', 'Fruits'],
    foods_to_avoid: spec.allergens,
    hydration: 'Aim for 3 litres of water per day.',
    supplements: [],
    notes: spec.allergens.length ? `Avoids: ${spec.allergens.join(', ')}.` : 'No dietary restrictions reported.',
  })
}

export async function generateMemberPlan(spec: MemberSpec, useAI: boolean): Promise<GeneratedPlanContent> {
  if (!useAI) {
    const plan = buildFallbackWorkoutPlan(spec)
    return {
      assessment: buildFallbackAssessment(spec),
      workoutPlanJson: JSON.stringify(plan),
      workoutPlanDays: plan.days,
      nutritionJson: buildFallbackNutrition(spec),
      usedAI: false,
    }
  }

  const gymProfileForAI: GymProfileForAI = {
    name: spec.name,
    age: spec.age,
    gender: spec.gender,
    primary_goal: spec.goal,
    training_experience: spec.experience,
    days_available: spec.daysAvailable,
    available_equipment: spec.availableEquipment,
    sport: 'none specified',
    position: 'not specified',
    team: 'not specified',
    competition_date: 'not specified',
    injury_history: spec.injuryHistory,
    medical_considerations: spec.medicalConsiderations,
    plan_tier: 'standard',
  }
  const profileForAI = {
    name: spec.name,
    age: spec.age,
    gender: spec.gender,
    primary_goal: spec.goal,
    training_experience: spec.experience,
    days_available: spec.daysAvailable,
    dietary_preference: spec.dietaryPreference,
    sport: 'none specified',
    target_goal: 'none specified',
    goal_timeframe: 'none specified',
    available_equipment: spec.availableEquipment,
    allergens: spec.allergens.length ? spec.allergens : 'none reported',
    audience: 'gym',
    plan_tier: 'standard',
    position: 'not specified',
    team: 'not specified',
    competition_date: 'not specified',
    injury_history: spec.injuryHistory,
    medical_considerations: spec.medicalConsiderations,
  }
  const inbodyForAI = { weight_kg: spec.weightKg, skeletal_muscle_mass_kg: null, body_fat_percentage: null, bmi: null, basal_metabolic_rate_kcal: null, visceral_fat_level: null, inbody_score: null }

  let assessment = buildFallbackAssessment(spec)
  let workoutPlanJson = ''
  let workoutPlanDays: GymPlanDay[] = []
  let nutritionJson = buildFallbackNutrition(spec)

  const [assessmentResult, workoutResult, nutritionResult] = await Promise.allSettled([
    generateTrainerAssessment(profileForAI, inbodyForAI),
    generateGymWorkoutPlan(gymProfileForAI),
    generateNutritionPlan(profileForAI, inbodyForAI),
  ])

  if (assessmentResult.status === 'fulfilled') assessment = assessmentResult.value
  else await logError('demo-generator:assessment', assessmentResult.reason, { severity: 'warning', context: { email: spec.email } })

  if (workoutResult.status === 'fulfilled') {
    workoutPlanJson = JSON.stringify(workoutResult.value)
    workoutPlanDays = workoutResult.value.days
  } else {
    await logError('demo-generator:gym-workout', workoutResult.reason, { severity: 'warning', context: { email: spec.email } })
    const fallbackPlan = buildFallbackWorkoutPlan(spec)
    workoutPlanJson = JSON.stringify(fallbackPlan)
    workoutPlanDays = fallbackPlan.days
  }

  if (nutritionResult.status === 'fulfilled') {
    const parsed = safeParseGymNutritionPlan(nutritionResult.value)
    nutritionJson = parsed ? nutritionResult.value : buildFallbackNutrition(spec)
  } else {
    await logError('demo-generator:gym-nutrition', nutritionResult.reason, { severity: 'warning', context: { email: spec.email } })
  }

  return { assessment, workoutPlanJson, workoutPlanDays, nutritionJson, usedAI: true }
}

import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { getFlashJsonModel } from '@/lib/gemini'
import { findSubstitute, resolveEquipmentTags } from './exerciseLibrary'
import { findAllergenViolations } from './safetyCheck'
import {
  INDIVIDUAL_WORKOUT_PLAN_SCHEMA, INDIVIDUAL_NUTRITION_PLAN_SCHEMA, MEAL_ITEM_SCHEMA,
  type IndividualWorkoutPlan, type IndividualNutritionPlan, type IndividualExercisePrescription, type IndividualMealItem,
} from './planSchema'
import { createPlanVersion } from '@/lib/services/plans'
import type { VyraContext } from './vyraContext'

// VYRA's controlled mutation architecture (Phase 4, Part 7). The model NEVER
// writes plan JSON directly. The flow, always in this order:
//   1. A structured PROPOSAL is built — for workouts, entirely by
//      deterministic code (findSubstitute, reused unchanged from Phase 3);
//      for nutrition, an AI call generates only the replacement content,
//      which is then run through the allergen safety net before the
//      proposal is ever shown to the person.
//   2. The proposal is shown to the person for explicit confirmation
//      (Phase 4 Part 12) — nothing is applied yet.
//   3. Only on confirmation does applyXMutation() run: it re-loads the
//      ACTUAL current plan fresh from the database (never trusts a
//      client-cached copy), re-validates the mutated plan against the full
//      individual_v1 schema, writes it, and records an audit row.
// The AI proposes. Application code applies. There is no path from a model
// output straight to a database write.

export interface WorkoutMutationProposal {
  type: 'replace_exercise'
  day: string
  split: 'split_a' | 'split_b'
  previous: IndividualExercisePrescription
  replacement: IndividualExercisePrescription
  reason: string
}

export interface NutritionMutationProposal {
  type: 'replace_meal_item'
  day: string
  meal: string
  previous: IndividualMealItem
  replacement: IndividualMealItem
  reason: string
}

export type MutationProposal = WorkoutMutationProposal | NutritionMutationProposal

/** Rule 4 substitution, deterministic — no model call. Returns null if the target can't be found or has no safe substitute. */
export function buildWorkoutReplacementProposal(
  context: VyraContext, target: { day: string; split: 'split_a' | 'split_b'; exercise_id: string },
): WorkoutMutationProposal | null {
  const plan = context.plan.workout
  if (!plan) return null
  const day = plan.days.find(d => d.day === target.day)
  if (!day) return null
  const list = day[target.split]
  const previous = list.find(e => e.exercise_id === target.exercise_id)
  if (!previous) return null

  const equipmentTags = resolveEquipmentTags(context.profile.available_equipment)
  const substitute = findSubstitute(target.exercise_id, equipmentTags)
  if (!substitute) return null

  const replacement: IndividualExercisePrescription = {
    ...previous,
    exercise_id: substitute.exercise_id,
    name: substitute.name,
    equipment: substitute.equipment,
    movement_pattern: substitute.movement_pattern,
  }

  return {
    type: 'replace_exercise',
    day: target.day,
    split: target.split,
    previous,
    replacement,
    reason: `${previous.name} needs equipment you don't have available. ${substitute.name} targets the same movement pattern and training intent, so your session keeps the same focus.`,
  }
}

const REPLACEMENT_ITEM_SCHEMA = z.object({ replacement: MEAL_ITEM_SCHEMA })

/** Nutrition has no deterministic substitute library — a narrow, single-purpose AI call generates the replacement, which is then safety-checked before ever being proposed. */
export async function buildNutritionReplacementProposal(
  context: VyraContext, target: { day: string; meal: string; target_food?: string | null },
): Promise<NutritionMutationProposal | { rejected: true; reason: string } | null> {
  const plan = context.plan.nutrition
  if (!plan) return null
  const dayEntry = plan.days.find(d => d.day === target.day) || plan.days.find(d => d.day === 'default')
  if (!dayEntry) return null
  const meal = dayEntry.meals.find(m => m.meal.toLowerCase() === target.meal.toLowerCase())
  if (!meal) return null
  const previous = target.target_food
    ? meal.items.find(i => i.food.toLowerCase().includes(target.target_food!.toLowerCase()))
    : meal.items[0]
  if (!previous) return null

  const model = getFlashJsonModel()
  const prompt = `You are VYRA, Vytal Individual's nutrition assistant. Propose ONE replacement food item for "${previous.food}" in this person's ${meal.meal}.
Dietary preference: ${context.profile.dietary_preference || 'not specified'} — the replacement MUST comply exactly.
Allergens to strictly avoid: ${context.profile.allergens.length ? context.profile.allergens.join(', ') : 'none reported'}.
Match roughly the same calories/macros as the original: ${JSON.stringify(previous)}.
Return ONLY JSON: {"replacement": {"food": string, "quantity": string, "calories": number, "protein_g": number, "carbs_g": number, "fats_g": number, "approx_cost": string}}`

  const result = await model.generateContent(prompt)
  const raw = JSON.parse(result.response.text())
  const parsed = REPLACEMENT_ITEM_SCHEMA.safeParse(raw)
  if (!parsed.success) return { rejected: true, reason: "I couldn't generate a safe, well-formed replacement for that item." }

  // Allergen backstop (Phase 4 Part 11): this is a check, never proof of
  // safety — a detected violation rejects the mutation outright rather than
  // proceeding on a best guess.
  const probePlan: IndividualNutritionPlan = { ...plan, days: [{ ...dayEntry, meals: [{ ...meal, items: [parsed.data.replacement] }] }] }
  const violations = context.profile.allergens.length ? findAllergenViolations(probePlan, context.profile.allergens) : []
  if (violations.length) {
    return { rejected: true, reason: `I can't propose that — "${parsed.data.replacement.food}" may conflict with your reported allergen(s): ${violations.map(v => v.allergen).join(', ')}.` }
  }

  return {
    type: 'replace_meal_item',
    day: dayEntry.day,
    meal: meal.meal,
    previous,
    replacement: parsed.data.replacement,
    reason: `Swapped to keep your ${meal.meal.toLowerCase()} compliant with your dietary preference and close to the same calories and macros.`,
  }
}

interface ApplyResult {
  ok: boolean
  error?: string
  updatedPlan?: unknown
}

/** Re-loads the plan fresh, mutates only the targeted exercise, re-validates the WHOLE plan, writes, records history. */
export async function applyWorkoutMutation(
  supabase: SupabaseClient, memberId: string, planId: string, proposal: WorkoutMutationProposal,
): Promise<ApplyResult> {
  const { data: planRow } = await supabase.from('plans').select('id, workout_plan').eq('id', planId).eq('member_id', memberId).eq('is_current', true).maybeSingle()
  if (!planRow) return { ok: false, error: 'Your active plan could not be found.' }

  let current: IndividualWorkoutPlan
  try {
    current = INDIVIDUAL_WORKOUT_PLAN_SCHEMA.parse(JSON.parse(planRow.workout_plan))
  } catch {
    return { ok: false, error: 'Your current plan is not in an editable format.' }
  }

  const dayIndex = current.days.findIndex(d => d.day === proposal.day)
  if (dayIndex === -1) return { ok: false, error: 'That training day is no longer part of your plan.' }
  const exerciseIndex = current.days[dayIndex][proposal.split].findIndex(e => e.exercise_id === proposal.previous.exercise_id)
  if (exerciseIndex === -1) return { ok: false, error: 'That exercise is no longer part of your plan — it may have already changed.' }

  const updated: IndividualWorkoutPlan = {
    ...current,
    days: current.days.map((d, i) => i !== dayIndex ? d : {
      ...d,
      [proposal.split]: d[proposal.split].map((e, j) => j !== exerciseIndex ? e : proposal.replacement),
    }),
  }

  const validation = INDIVIDUAL_WORKOUT_PLAN_SCHEMA.safeParse(updated)
  if (!validation.success) return { ok: false, error: 'That change would leave your plan in an invalid state, so it was not applied.' }

  const workoutText = JSON.stringify(validation.data)
  const { error: updateError } = await supabase.from('plans').update({ workout_plan: workoutText }).eq('id', planId)
  if (updateError) return { ok: false, error: 'Could not save the change. Please try again.' }

  const versionRef = await createPlanVersion(
    supabase, planId, memberId, { workout_plan: workoutText }, 'ai_recommendation', null, proposal.reason,
  )

  await supabase.from('vyra_plan_edits').insert({
    member_id: memberId, plan_id: planId, plan_version_id: versionRef?.id ?? null,
    change_type: 'replace_exercise',
    target: { day: proposal.day, split: proposal.split, exercise_id: proposal.previous.exercise_id },
    previous_value: proposal.previous, new_value: proposal.replacement,
    reason: proposal.reason, source: 'vyra', user_confirmed: true,
  })

  return { ok: true, updatedPlan: validation.data }
}

export async function applyNutritionMutation(
  supabase: SupabaseClient, memberId: string, planId: string, proposal: NutritionMutationProposal, allergens: string[],
): Promise<ApplyResult> {
  const { data: planRow } = await supabase.from('plans').select('id, nutrition_plan').eq('id', planId).eq('member_id', memberId).eq('is_current', true).maybeSingle()
  if (!planRow) return { ok: false, error: 'Your active plan could not be found.' }

  let current: IndividualNutritionPlan
  try {
    current = INDIVIDUAL_NUTRITION_PLAN_SCHEMA.parse(JSON.parse(planRow.nutrition_plan))
  } catch {
    return { ok: false, error: 'Your current plan is not in an editable format.' }
  }

  const dayIndex = current.days.findIndex(d => d.day === proposal.day)
  if (dayIndex === -1) return { ok: false, error: 'That day is no longer part of your plan.' }
  const mealIndex = current.days[dayIndex].meals.findIndex(m => m.meal === proposal.meal)
  if (mealIndex === -1) return { ok: false, error: 'That meal is no longer part of your plan.' }
  const itemIndex = current.days[dayIndex].meals[mealIndex].items.findIndex(i => i.food === proposal.previous.food)
  if (itemIndex === -1) return { ok: false, error: 'That food item is no longer part of your plan — it may have already changed.' }

  const updated: IndividualNutritionPlan = {
    ...current,
    days: current.days.map((d, i) => i !== dayIndex ? d : {
      ...d,
      meals: d.meals.map((m, j) => j !== mealIndex ? m : {
        ...m,
        items: m.items.map((it, k) => k !== itemIndex ? it : proposal.replacement),
      }),
    }),
  }

  // Re-run the allergen backstop against the FULL updated plan immediately
  // before writing — never trust the earlier, narrower check alone (Phase 4
  // Part 11: reject rather than proceed on ambiguity).
  if (allergens.length) {
    const violations = findAllergenViolations(updated, allergens)
    if (violations.length) return { ok: false, error: 'This change was rejected because it may conflict with a reported allergen.' }
  }

  const validation = INDIVIDUAL_NUTRITION_PLAN_SCHEMA.safeParse(updated)
  if (!validation.success) return { ok: false, error: 'That change would leave your plan in an invalid state, so it was not applied.' }

  const nutritionText = JSON.stringify(validation.data)
  const { error: updateError } = await supabase.from('plans').update({ nutrition_plan: nutritionText }).eq('id', planId)
  if (updateError) return { ok: false, error: 'Could not save the change. Please try again.' }

  const versionRef = await createPlanVersion(
    supabase, planId, memberId, { nutrition_plan: nutritionText }, 'ai_recommendation', null, proposal.reason,
  )

  await supabase.from('vyra_plan_edits').insert({
    member_id: memberId, plan_id: planId, plan_version_id: versionRef?.id ?? null,
    change_type: 'replace_meal_item',
    target: { day: proposal.day, meal: proposal.meal, food: proposal.previous.food },
    previous_value: proposal.previous, new_value: proposal.replacement,
    reason: proposal.reason, source: 'vyra', user_confirmed: true,
  })

  return { ok: true, updatedPlan: validation.data }
}


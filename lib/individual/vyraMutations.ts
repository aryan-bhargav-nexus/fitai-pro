import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { getFlashJsonModel } from '@/lib/gemini'
import { findSubstitute, resolveEquipmentTags } from './exerciseLibrary'
import { findAllergenViolations } from './safetyCheck'
import {
  INDIVIDUAL_WORKOUT_PLAN_SCHEMA, INDIVIDUAL_NUTRITION_PLAN_SCHEMA, MEAL_ITEM_SCHEMA, MEAL_SCHEMA,
  type IndividualWorkoutPlan, type IndividualNutritionPlan, type IndividualExercisePrescription, type IndividualMealItem,
  type IndividualMeal, type IndividualDayNutrition,
} from './planSchema'
import { createPlanVersion } from '@/lib/services/plans'
import { createDurableMemory } from './vyraMemory'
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

export interface MealReplacementProposal {
  type: 'replace_meal'
  day: string
  previousMeal: IndividualMeal
  newMeal: IndividualMeal
  reason: string
}

export interface RecurringConstraintChange {
  meal: string
  previous: IndividualMealItem
  replacement: IndividualMealItem
}

export interface RecurringConstraintProposal {
  type: 'add_recurring_dietary_constraint'
  day: string
  constraint: string
  changes: RecurringConstraintChange[]
  reason: string
}

export type MutationProposal = WorkoutMutationProposal | NutritionMutationProposal | MealReplacementProposal | RecurringConstraintProposal

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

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
  // Phase 2 hardening: the read above only proves the plan WAS current at
  // that moment — a regeneration (or another mutation) can flip is_current
  // off in the gap between that read and this write. Re-asserting
  // is_current=true here, and checking how many rows it actually matched,
  // is what stops VYRA from silently writing into a now-historical plan row
  // that the person can no longer see (see Phase 2 report, VYRA race).
  const { data: updatedRows, error: updateError } = await supabase
    .from('plans')
    .update({ workout_plan: workoutText })
    .eq('id', planId)
    .eq('member_id', memberId)
    .eq('is_current', true)
    .select('id')
  if (updateError) return { ok: false, error: 'Could not save the change. Please try again.' }
  if (!updatedRows || updatedRows.length === 0) {
    return { ok: false, error: 'Your plan was just updated elsewhere, so this change could not be applied. Please refresh and try again.' }
  }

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
  // Phase 2 hardening — see the matching comment in applyWorkoutMutation.
  const { data: updatedRows, error: updateError } = await supabase
    .from('plans')
    .update({ nutrition_plan: nutritionText })
    .eq('id', planId)
    .eq('member_id', memberId)
    .eq('is_current', true)
    .select('id')
  if (updateError) return { ok: false, error: 'Could not save the change. Please try again.' }
  if (!updatedRows || updatedRows.length === 0) {
    return { ok: false, error: 'Your plan was just updated elsewhere, so this change could not be applied. Please refresh and try again.' }
  }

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

// ─────────────────────────────────────────────────────────────────────────
// REPLACE_MEAL — Phase 4 Finalization Part 2. "I don't like this
// breakfast" / "Replace my Monday dinner." Same controlled-mutation
// discipline as everything above: the AI generates ONE candidate
// replacement meal, the allergen backstop runs before it's ever proposed,
// and applying it re-loads, re-validates, and re-checks safety fresh.

const MEAL_REPLACEMENT_SCHEMA = z.object({ replacement: MEAL_SCHEMA })

export async function buildMealReplacementProposal(
  context: VyraContext, target: { day: string; meal: string },
): Promise<MealReplacementProposal | { rejected: true; reason: string } | null> {
  const plan = context.plan.nutrition
  if (!plan) return null
  const dayEntry = plan.days.find(d => d.day === target.day) || plan.days.find(d => d.day === 'default')
  if (!dayEntry) return null
  const meal = dayEntry.meals.find(m => m.meal.toLowerCase() === target.meal.toLowerCase())
  if (!meal) return null

  const model = getFlashJsonModel()
  const prompt = `You are VYRA, Vytal Individual's nutrition assistant. The person wants a different ${meal.meal.toLowerCase()} than what's currently planned — propose ONE complete replacement meal serving the same nutritional purpose.
Current meal: ${JSON.stringify(meal)}
Dietary preference: ${context.profile.dietary_preference || 'not specified'} — the replacement MUST comply exactly.
Allergens to strictly avoid: ${context.profile.allergens.length ? context.profile.allergens.join(', ') : 'none reported'}.
Match roughly the same total calories/macros as the current meal. Keep the same "meal" name ("${meal.meal}") and a similar "time" if the original had one.
Return ONLY JSON: {"replacement": {"meal": "${meal.meal}", "time": string, "items": [{"food": string, "quantity": string, "calories": number, "protein_g": number, "carbs_g": number, "fats_g": number, "approx_cost": string}], "dietary_tags": string[]}}`

  const result = await model.generateContent(prompt)
  let raw: unknown
  try { raw = JSON.parse(result.response.text()) } catch { return { rejected: true, reason: "I couldn't generate a valid replacement meal." } }
  const parsed = MEAL_REPLACEMENT_SCHEMA.safeParse(raw)
  if (!parsed.success) return { rejected: true, reason: "I couldn't generate a well-formed replacement meal." }

  const probePlan: IndividualNutritionPlan = { ...plan, days: [{ ...dayEntry, meals: [parsed.data.replacement] }] }
  const violations = context.profile.allergens.length ? findAllergenViolations(probePlan, context.profile.allergens) : []
  if (violations.length) {
    return { rejected: true, reason: `I can't propose that — it may conflict with your reported allergen(s): ${violations.map(v => v.allergen).join(', ')}.` }
  }

  return {
    type: 'replace_meal',
    day: dayEntry.day,
    previousMeal: meal,
    newMeal: parsed.data.replacement,
    reason: `A full ${meal.meal.toLowerCase()} swap, matched to your dietary preference and similar calories and macros.`,
  }
}

export async function applyMealReplacementMutation(
  supabase: SupabaseClient, memberId: string, planId: string, proposal: MealReplacementProposal, allergens: string[],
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
  const mealIndex = current.days[dayIndex].meals.findIndex(m => m.meal === proposal.previousMeal.meal)
  if (mealIndex === -1) return { ok: false, error: 'That meal is no longer part of your plan — it may have already changed.' }

  const updated: IndividualNutritionPlan = {
    ...current,
    days: current.days.map((d, i) => i !== dayIndex ? d : { ...d, meals: d.meals.map((m, j) => j !== mealIndex ? m : proposal.newMeal) }),
  }

  if (allergens.length) {
    const violations = findAllergenViolations(updated, allergens)
    if (violations.length) return { ok: false, error: 'This change was rejected because it may conflict with a reported allergen.' }
  }

  const validation = INDIVIDUAL_NUTRITION_PLAN_SCHEMA.safeParse(updated)
  if (!validation.success) return { ok: false, error: 'That change would leave your plan in an invalid state, so it was not applied.' }

  const nutritionText = JSON.stringify(validation.data)
  // Phase 3D hardening: this mutation type previously updated by `.eq('id',
  // planId)` alone, unlike applyWorkoutMutation/applyNutritionMutation's
  // is_current re-assertion — see the matching comment there. Brought into
  // line so every mutation type closes the same read-write race.
  const { data: updatedRows, error: updateError } = await supabase
    .from('plans')
    .update({ nutrition_plan: nutritionText })
    .eq('id', planId)
    .eq('member_id', memberId)
    .eq('is_current', true)
    .select('id')
  if (updateError) return { ok: false, error: 'Could not save the change. Please try again.' }
  if (!updatedRows || updatedRows.length === 0) {
    return { ok: false, error: 'Your plan was just updated elsewhere, so this change could not be applied. Please refresh and try again.' }
  }

  const versionRef = await createPlanVersion(
    supabase, planId, memberId, { nutrition_plan: nutritionText }, 'ai_recommendation', null, proposal.reason,
  )

  await supabase.from('vyra_plan_edits').insert({
    member_id: memberId, plan_id: planId, plan_version_id: versionRef?.id ?? null,
    change_type: 'replace_meal',
    target: { day: proposal.day, meal: proposal.previousMeal.meal },
    previous_value: proposal.previousMeal, new_value: proposal.newMeal,
    reason: proposal.reason, source: 'vyra', user_confirmed: true,
  })

  return { ok: true, updatedPlan: validation.data }
}

// ─────────────────────────────────────────────────────────────────────────
// RECURRING DIETARY CONSTRAINT — Phase 4 Finalization Part 1. "I don't eat
// non-veg on Mondays" must (a) update every currently-conflicting meal on
// that day in the ACTIVE plan, atomically, and (b) — only once (a)
// succeeds — store it as durable memory so future generations respect it.
// Never the reverse order (Finalization Part 1's explicit "IMPORTANT").

const WEEKDAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const
type Weekday = (typeof WEEKDAYS)[number]

function normalizeDayKey(raw: string): Weekday | null {
  const key = raw.trim().toLowerCase()
  return (WEEKDAYS as readonly string[]).includes(key) ? (key as Weekday) : null
}

const RECURRING_CHANGES_SCHEMA = z.object({
  changes: z.array(z.object({
    meal: z.string().min(1),
    previous_food: z.string().min(1),
    replacement: MEAL_ITEM_SCHEMA,
  })).max(15),
})

/**
 * Identifies every meal item on `dayRaw` that conflicts with `constraintText`
 * and proposes one replacement each. Every "previous_food" the model names
 * is re-verified against the plan's REAL items before it's trusted — an
 * AI-hallucinated target is rejected here, not applied (Finalization Part 6).
 */
export async function buildRecurringConstraintProposal(
  context: VyraContext, dayRaw: string, constraintText: string,
): Promise<RecurringConstraintProposal | { rejected: true; reason: string } | null> {
  const day = normalizeDayKey(dayRaw)
  if (!day) return null
  const plan = context.plan.nutrition
  if (!plan) return null
  const dayEntry = plan.days.find(d => d.day === day) || plan.days.find(d => d.day === 'default')
  if (!dayEntry) return null

  const model = getFlashJsonModel()
  const prompt = `You are VYRA, Vytal Individual's nutrition assistant. The person just told you a recurring constraint for ${day}: "${constraintText}".
Here are ${day}'s current meals (this may be the default day's meals if no ${day}-specific plan exists yet):
${JSON.stringify(dayEntry.meals, null, 2)}
Dietary preference: ${context.profile.dietary_preference || 'not specified'}. Allergens to strictly avoid: ${context.profile.allergens.length ? context.profile.allergens.join(', ') : 'none reported'}.
Identify ONLY the specific food items that actually conflict with the new constraint, and propose one replacement for each — leave everything else on this day unchanged. Most items likely do NOT need to change. If nothing conflicts, return an empty "changes" array.
Return ONLY JSON: {"changes": [{"meal": string, "previous_food": string (must match a real food listed above, verbatim), "replacement": {"food": string, "quantity": string, "calories": number, "protein_g": number, "carbs_g": number, "fats_g": number, "approx_cost": string}}]}`

  const result = await model.generateContent(prompt)
  let raw: unknown
  try { raw = JSON.parse(result.response.text()) } catch { return { rejected: true, reason: "I couldn't work out what needs to change for that." } }
  const parsed = RECURRING_CHANGES_SCHEMA.safeParse(raw)
  if (!parsed.success) return { rejected: true, reason: "I couldn't generate valid replacements for that constraint." }
  if (parsed.data.changes.length === 0) {
    return { rejected: true, reason: `I checked ${capitalize(day)}'s meals and didn't find anything that conflicts with that — nothing needs to change.` }
  }

  const changes: RecurringConstraintChange[] = []
  for (const change of parsed.data.changes) {
    const meal = dayEntry.meals.find(m => m.meal.toLowerCase() === change.meal.toLowerCase())
    if (!meal) return { rejected: true, reason: `I identified a change to a meal that isn't actually part of ${capitalize(day)}'s plan, so I stopped rather than guess.` }
    const previous = meal.items.find(i => i.food.toLowerCase() === change.previous_food.toLowerCase())
    if (!previous) return { rejected: true, reason: `I identified a food item that isn't actually in your ${meal.meal}, so I stopped rather than guess.` }
    changes.push({ meal: meal.meal, previous, replacement: change.replacement })
  }

  // Allergen backstop across the WHOLE resulting day, atomically — one
  // violation anywhere rejects every proposed change, never a partial list
  // (Finalization Part 3).
  if (context.profile.allergens.length) {
    const probeMeals = dayEntry.meals.map(m => {
      const relevant = changes.filter(c => c.meal === m.meal)
      if (!relevant.length) return m
      return { ...m, items: m.items.map(it => relevant.find(c => c.previous.food === it.food)?.replacement || it) }
    })
    const probePlan: IndividualNutritionPlan = { ...plan, days: [{ ...dayEntry, meals: probeMeals }] }
    const violations = findAllergenViolations(probePlan, context.profile.allergens)
    if (violations.length) {
      return { rejected: true, reason: `I can't apply this — one of the replacements may conflict with your reported allergen(s): ${violations.map(v => v.allergen).join(', ')}. No changes were made.` }
    }
  }

  return {
    type: 'add_recurring_dietary_constraint',
    day, constraint: constraintText, changes,
    reason: `You told VYRA: "${constraintText}". This updates every ${capitalize(day)} meal that conflicted with it.`,
  }
}

/** Applies every change in one atomic write — any missing target aborts the whole batch before anything is written. */
export async function applyRecurringConstraintMutation(
  supabase: SupabaseClient, memberId: string, planId: string, proposal: RecurringConstraintProposal, allergens: string[],
): Promise<ApplyResult> {
  const { data: planRow } = await supabase.from('plans').select('id, nutrition_plan').eq('id', planId).eq('member_id', memberId).eq('is_current', true).maybeSingle()
  if (!planRow) return { ok: false, error: 'Your active plan could not be found.' }

  let current: IndividualNutritionPlan
  try {
    current = INDIVIDUAL_NUTRITION_PLAN_SCHEMA.parse(JSON.parse(planRow.nutrition_plan))
  } catch {
    return { ok: false, error: 'Your current plan is not in an editable format.' }
  }

  const baseline = current.days.find(d => d.day === proposal.day) || current.days.find(d => d.day === 'default')
  if (!baseline) return { ok: false, error: 'That day is no longer part of your plan.' }

  // Apply every change to a working copy. Any single missing target aborts
  // the ENTIRE batch here, before any write happens — succeed completely or
  // fail without partial modification (Finalization Part 3).
  let workingMeals = baseline.meals
  for (const change of proposal.changes) {
    const mealIndex = workingMeals.findIndex(m => m.meal === change.meal)
    if (mealIndex === -1) return { ok: false, error: `${change.meal} is no longer part of your plan — it may have already changed. No changes were made.` }
    const itemIndex = workingMeals[mealIndex].items.findIndex(i => i.food === change.previous.food)
    if (itemIndex === -1) return { ok: false, error: `${change.previous.food} is no longer part of your ${change.meal} — it may have already changed. No changes were made.` }
    workingMeals = workingMeals.map((m, i) => i !== mealIndex ? m : { ...m, items: m.items.map((it, j) => j !== itemIndex ? it : change.replacement) })
  }

  const newDayEntry: IndividualDayNutrition = { day: proposal.day as IndividualDayNutrition['day'], meals: workingMeals, day_constraint_note: proposal.constraint }
  const hasExistingOverride = current.days.some(d => d.day === proposal.day)
  // Replacing (never appending to) any existing override for this weekday
  // is what makes re-applying the same constraint idempotent (Finalization
  // Part 1) — the end state is the same regardless of how many times this
  // runs, rather than accumulating duplicate day entries.
  const updatedDays = hasExistingOverride
    ? current.days.map(d => d.day === proposal.day ? newDayEntry : d)
    : [...current.days, newDayEntry]

  const existingConstraints = (current.recurring_constraints || []).filter(c => c.day !== proposal.day)
  const updatedConstraints = [...existingConstraints, { day: proposal.day as Weekday, constraint: proposal.constraint }]

  const updated: IndividualNutritionPlan = { ...current, days: updatedDays, recurring_constraints: updatedConstraints }

  if (allergens.length) {
    const violations = findAllergenViolations(updated, allergens)
    if (violations.length) return { ok: false, error: 'This change was rejected because it may conflict with a reported allergen. No changes were made.' }
  }

  const validation = INDIVIDUAL_NUTRITION_PLAN_SCHEMA.safeParse(updated)
  if (!validation.success) return { ok: false, error: 'That change would leave your plan in an invalid state, so nothing was applied.' }

  const nutritionText = JSON.stringify(validation.data)
  // Phase 3D hardening — see the matching comment in applyMealReplacementMutation.
  const { data: updatedRows, error: updateError } = await supabase
    .from('plans')
    .update({ nutrition_plan: nutritionText })
    .eq('id', planId)
    .eq('member_id', memberId)
    .eq('is_current', true)
    .select('id')
  if (updateError) return { ok: false, error: 'Could not save the change. Please try again.' }
  if (!updatedRows || updatedRows.length === 0) {
    return { ok: false, error: 'Your plan was just updated elsewhere, so this change could not be applied. Please refresh and try again.' }
  }

  const versionRef = await createPlanVersion(
    supabase, planId, memberId, { nutrition_plan: nutritionText }, 'ai_recommendation', null, proposal.reason,
  )

  // One audit row per changed item, all referencing the same plan version —
  // a single logical batch, not N independent edits.
  if (proposal.changes.length) {
    await supabase.from('vyra_plan_edits').insert(
      proposal.changes.map(change => ({
        member_id: memberId, plan_id: planId, plan_version_id: versionRef?.id ?? null,
        change_type: 'replace_meal_item',
        target: { day: proposal.day, meal: change.meal, food: change.previous.food, batch: 'recurring_constraint' },
        previous_value: change.previous, new_value: change.replacement,
        reason: proposal.reason, source: 'vyra', user_confirmed: true,
      })),
    )
  }

  return { ok: true, updatedPlan: validation.data }
}

export interface RecurringConstraintApplyResult {
  ok: boolean
  planUpdated: boolean
  memorySaved: boolean
  error?: string
  warning?: string
}

/**
 * Orchestrates plan-then-memory, in that fixed order, as one controlled
 * server-side operation (Finalization Part 1). If the plan mutation fails,
 * memory is never written — VYRA must never "remember" a constraint the
 * active plan still visibly violates. If the plan mutation succeeds but the
 * memory write fails, the plan is NOT rolled back (it is already valid,
 * safety-checked, and exactly what was confirmed) — the response instead
 * reports the partial outcome honestly via `warning`, rather than the
 * caller claiming both operations succeeded when only one did.
 */
export async function applyRecurringConstraintAndRemember(
  supabase: SupabaseClient, memberId: string, planId: string, proposal: RecurringConstraintProposal, allergens: string[],
  memory: { memoryType: string; memoryKey: string; memoryValue: string },
): Promise<RecurringConstraintApplyResult> {
  const planResult = await applyRecurringConstraintMutation(supabase, memberId, planId, proposal, allergens)
  if (!planResult.ok) {
    return { ok: false, planUpdated: false, memorySaved: false, error: planResult.error }
  }

  const memoryResult = await createDurableMemory(supabase, {
    memberId, memoryType: memory.memoryType, memoryKey: memory.memoryKey, memoryValue: memory.memoryValue,
    structuredValue: { day: proposal.day, constraint: proposal.constraint },
  })

  if (!memoryResult.ok) {
    return {
      ok: true, planUpdated: true, memorySaved: false,
      warning: "Your plan was updated, but I couldn't save this as a standing preference for future plans — you may want to tell me again next time.",
    }
  }

  return { ok: true, planUpdated: true, memorySaved: true }
}

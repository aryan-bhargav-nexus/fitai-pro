import type { IndividualNutritionPlan } from '@/lib/individual/planSchema'
import type { GymNutritionPlan } from '@/lib/gym/planSchema'

// Phase 3C Part 11 — one shared, compact nutrition summary shape for both
// products. Individual's plan has always been fully structured
// (lib/individual/planSchema.ts); Gym's gained a schema this phase
// (lib/gym/planSchema.ts::GYM_NUTRITION_PLAN_SCHEMA). Both funnel into this
// same shape so the prompt-rendering code downstream doesn't need to know
// which product it's serializing. Never invents a macro/meal that isn't in
// the actual plan data (Part 11's explicit requirement) — an absent field
// stays null/empty, never a guessed number.

export interface NutritionMealSummary {
  meal: string
  time?: string | null
  items: string[]
}

export interface NutritionSummary {
  hasPlan: boolean
  calorieTarget: number | null
  proteinG: number | null
  carbsG: number | null
  fatsG: number | null
  overview: string | null
  meals: NutritionMealSummary[]
  /** Which day's meals `meals` represents, when the plan is day-specific
   *  (Individual only — Gym's plan is a single flat day). */
  dayLabel?: string | null
}

const EMPTY_SUMMARY: NutritionSummary = {
  hasPlan: false, calorieTarget: null, proteinG: null, carbsG: null, fatsG: null, overview: null, meals: [],
}

export function summarizeIndividualNutritionPlan(
  plan: IndividualNutritionPlan | null,
  dayOverride?: string,
): NutritionSummary {
  if (!plan) return EMPTY_SUMMARY

  const dayEntry = (dayOverride ? plan.days.find(d => d.day === dayOverride) : undefined)
    ?? plan.days.find(d => d.day === 'default')
    ?? plan.days[0]
    ?? null

  const meals: NutritionMealSummary[] = dayEntry
    ? dayEntry.meals.map(m => ({
      meal: m.meal,
      time: m.time ?? null,
      items: m.items.map(i => i.quantity ? `${i.food} (${i.quantity})` : i.food),
    }))
    : []

  return {
    hasPlan: true,
    calorieTarget: plan.daily_calories_target,
    proteinG: plan.protein_g_target,
    carbsG: plan.carbs_g_target,
    fatsG: plan.fats_g_target,
    overview: plan.overview,
    meals,
    dayLabel: dayEntry?.day ?? null,
  }
}

export function summarizeGymNutritionPlan(plan: GymNutritionPlan | null): NutritionSummary {
  if (!plan) return EMPTY_SUMMARY

  const meals: NutritionMealSummary[] = (plan.meal_plan ?? []).map(m => ({
    meal: m.meal,
    time: m.time ?? null,
    items: m.foods ?? [],
  }))

  return {
    hasPlan: true,
    calorieTarget: plan.daily_calories ?? null,
    proteinG: plan.protein_g ?? null,
    carbsG: plan.carbs_g ?? null,
    fatsG: plan.fats_g ?? null,
    overview: plan.overview ?? null,
    meals,
    dayLabel: null,
  }
}

/** Compact, bounded prompt-text rendering — never the raw plan object. */
export function serializeNutritionSummary(summary: NutritionSummary): string {
  if (!summary.hasPlan) return 'No nutrition plan on file yet.'

  const lines: string[] = []
  const macros = [
    summary.calorieTarget != null ? `${summary.calorieTarget} kcal` : null,
    summary.proteinG != null ? `${summary.proteinG}g protein` : null,
    summary.carbsG != null ? `${summary.carbsG}g carbs` : null,
    summary.fatsG != null ? `${summary.fatsG}g fats` : null,
  ].filter(Boolean)
  lines.push(`Daily target: ${macros.length ? macros.join(', ') : 'not specified in the plan'}.`)
  if (summary.overview) lines.push(`Overview: ${summary.overview}`)

  if (summary.meals.length === 0) {
    lines.push('No meal structure on file.')
  } else {
    lines.push(`Meals${summary.dayLabel && summary.dayLabel !== 'default' ? ` (${summary.dayLabel})` : ''}:`)
    for (const m of summary.meals) {
      lines.push(`  - ${m.meal}${m.time ? ` (${m.time})` : ''}: ${m.items.length ? m.items.join(', ') : 'not specified'}`)
    }
  }

  return lines.join('\n')
}

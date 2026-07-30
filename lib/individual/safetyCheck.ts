import type { IndividualNutritionPlan } from './planSchema'

// Vytal Individual — deterministic allergen safety net (Phase 3 Part 9/15).
// The prompt in generation.ts already instructs the model never to violate a
// reported allergen — this is the "trust but verify" layer on top: a plain
// keyword scan across the generated plan, run after generation and before
// the plan is trusted, per Phase 0.1's safety standard. It is NOT a
// substitute for the model's own compliance (it can't catch every hidden
// source), only a best-effort, false-positive-conscious backstop that is
// cheap to run and easy to reason about.
const ALLERGEN_KEYWORDS: Record<string, string[]> = {
  'milk': ['milk', 'dairy', 'paneer', 'cheese', 'yogurt', 'yoghurt', 'curd', 'ghee', 'butter', 'cream', 'whey'],
  'eggs': ['egg', 'eggs'],
  'peanuts': ['peanut', 'groundnut'],
  'tree nuts': ['almond', 'cashew', 'walnut', 'pistachio', 'hazelnut', 'pecan', 'macadamia'],
  'soy': ['soy', 'soya', 'tofu', 'edamame'],
  'wheat / gluten': ['wheat', 'gluten', 'maida', 'atta', 'bread', 'roti', 'chapati', 'seitan'],
  'fish': ['fish', 'salmon', 'tuna', 'mackerel', 'sardine', 'cod'],
  'shellfish': ['shrimp', 'prawn', 'crab', 'lobster', 'shellfish', 'squid', 'clam'],
  'sesame': ['sesame', 'til', 'tahini'],
  'mustard': ['mustard'],
  'celery': ['celery'],
  'lupin': ['lupin'],
  'molluscs': ['mollusc', 'mollusk', 'oyster', 'mussel', 'clam', 'squid'],
  'sulphites': ['sulphite', 'sulfite'],
}

function keywordsFor(allergenLabel: string): string[] {
  const key = allergenLabel.toLowerCase().trim()
  return ALLERGEN_KEYWORDS[key] || [key]
}

/**
 * Returns, for each reported allergen that appears to have been violated,
 * the allergen label and the specific food-text match found — empty array
 * means no violation was detected (not an absolute guarantee, a backstop).
 *
 * Generic over a flat list of food/ingredient text so both Individual (this
 * module) and Gym (lib/gym/planSchema.ts's gymNutritionFoodTexts) scan
 * against the exact same keyword table and matching logic — one allergen
 * engine, not two parallel ones.
 */
export function findAllergenViolationsInFoodTexts(
  foodTexts: string[],
  allergens: string[],
): { allergen: string; match: string }[] {
  if (!allergens.length) return []

  const haystack = foodTexts.join(' | ').toLowerCase()

  const violations: { allergen: string; match: string }[] = []
  for (const allergen of allergens) {
    for (const keyword of keywordsFor(allergen)) {
      const re = new RegExp(`\\b${escapeRegExp(keyword)}\\b`, 'i')
      if (re.test(haystack)) {
        violations.push({ allergen, match: keyword })
        break
      }
    }
  }
  return violations
}

export function findAllergenViolations(
  plan: IndividualNutritionPlan,
  allergens: string[],
): { allergen: string; match: string }[] {
  if (!allergens.length) return []

  const foodTexts: string[] = []
  for (const day of plan.days) {
    for (const meal of day.meals) {
      for (const item of meal.items) foodTexts.push(item.food)
      for (const alt of meal.alternatives || []) for (const item of alt) foodTexts.push(item.food)
    }
  }
  return findAllergenViolationsInFoodTexts(foodTexts, allergens)
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

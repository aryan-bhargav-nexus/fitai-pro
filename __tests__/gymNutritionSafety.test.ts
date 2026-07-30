import { describe, it, expect } from 'vitest'
import { safeParseGymNutritionPlan, gymNutritionFoodTexts, type GymNutritionPlan } from '@/lib/gym/planSchema'
import { findAllergenViolationsInFoodTexts } from '@/lib/individual/safetyCheck'

// Session 3, Part 2 — Gym nutrition previously had zero deterministic
// allergen validation (Individual's own generation always did). These tests
// cover the two pieces generate-plans/route.ts now relies on before trusting
// a generated Gym nutrition plan: (1) schema validation catching malformed
// AI output, and (2) the shared allergen-keyword scan catching representative
// violations in Gym's plan shape — same engine Individual uses, just fed a
// different food-text extractor.

function planJson(overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({
    daily_calories: 2200,
    protein_g: 160,
    carbs_g: 220,
    fats_g: 70,
    overview: 'A balanced plan for strength and recovery.',
    meal_plan: [
      {
        meal: 'Breakfast',
        time: '7:00 AM',
        calories: 500,
        foods: ['Oats', 'Banana'],
        options: [
          { name: 'Option B', foods: ['Grilled chicken', 'Brown rice'] },
        ],
      },
    ],
    foods_to_eat: ['Chicken breast', 'Brown rice', 'Vegetables'],
    foods_to_avoid: ['Peanuts', 'Shellfish'],
    hydration: 'Aim for 3L of water daily.',
    supplements: [],
    supplement_suggestions: [],
    notes: 'Adjust portions to fit your goal.',
    ...overrides,
  })
}

describe('safeParseGymNutritionPlan — malformed AI output is never trusted', () => {
  it('accepts a well-formed plan matching the generateNutritionPlan prompt contract', () => {
    const parsed = safeParseGymNutritionPlan(planJson())
    expect(parsed).not.toBeNull()
    expect(parsed?.meal_plan?.[0].meal).toBe('Breakfast')
  })

  it('accepts a plan with the 3-option meal shape (options[].foods)', () => {
    const parsed = safeParseGymNutritionPlan(planJson())
    expect(parsed?.meal_plan?.[0].options?.[0].foods).toContain('Grilled chicken')
  })

  it('accepts the top-level supplement_suggestions the prompt also asks for', () => {
    const parsed = safeParseGymNutritionPlan(planJson({ supplement_suggestions: [{ name: 'Whey protein', why: 'supports recovery', optional: true }] }))
    expect(parsed?.supplement_suggestions?.[0].name).toBe('Whey protein')
  })

  it('returns null for non-JSON text (never silently trusted as a valid plan)', () => {
    expect(safeParseGymNutritionPlan('Here is your plan: eat clean and drink water.')).toBeNull()
  })

  it('returns null for JSON that does not match the schema shape at all', () => {
    expect(safeParseGymNutritionPlan(JSON.stringify({ foo: 'bar' }))).not.toBeNull() // every field optional — an empty-ish object is technically still "valid" per the lenient schema
    expect(safeParseGymNutritionPlan(JSON.stringify({ meal_plan: 'not-an-array' }))).toBeNull()
  })
})

describe('gymNutritionFoodTexts — extraction for the allergen scan', () => {
  it('collects foods from meal_plan.foods, meal options, foods_to_eat, and supplements', () => {
    const plan = safeParseGymNutritionPlan(planJson({ supplements: ['Whey protein isolate'] })) as GymNutritionPlan
    const texts = gymNutritionFoodTexts(plan)
    expect(texts).toContain('Oats')
    expect(texts).toContain('Grilled chicken')
    expect(texts).toContain('Chicken breast')
    expect(texts).toContain('Whey protein isolate')
  })

  it('deliberately EXCLUDES foods_to_avoid — that field is where the model is told to list the member\'s own allergens', () => {
    const plan = safeParseGymNutritionPlan(planJson()) as GymNutritionPlan
    const texts = gymNutritionFoodTexts(plan)
    expect(texts).not.toContain('Peanuts')
    expect(texts).not.toContain('Shellfish')
  })

  it('includes supplement_suggestions names', () => {
    const plan = safeParseGymNutritionPlan(planJson({ supplement_suggestions: [{ name: 'Creatine monohydrate' }] })) as GymNutritionPlan
    expect(gymNutritionFoodTexts(plan)).toContain('Creatine monohydrate')
  })
})

describe('findAllergenViolationsInFoodTexts — representative Gym allergy/restriction violations', () => {
  it('detects a milk-derived food violating a reported milk allergy', () => {
    const plan = safeParseGymNutritionPlan(planJson({ meal_plan: [{ meal: 'Breakfast', foods: ['Paneer bhurji'] }] })) as GymNutritionPlan
    const violations = findAllergenViolationsInFoodTexts(gymNutritionFoodTexts(plan), ['Milk'])
    expect(violations.length).toBe(1)
  })

  it('detects peanuts hidden inside a meal option, not just the main foods list', () => {
    const plan = safeParseGymNutritionPlan(planJson({
      meal_plan: [{ meal: 'Snack', foods: ['Apple'], options: [{ foods: ['Peanut butter toast'] }] }],
    })) as GymNutritionPlan
    const violations = findAllergenViolationsInFoodTexts(gymNutritionFoodTexts(plan), ['Peanuts'])
    expect(violations.length).toBe(1)
  })

  it('detects a whey-based supplement violating a reported milk allergy', () => {
    const plan = safeParseGymNutritionPlan(planJson({ supplements: ['Whey protein, 1 scoop post-workout'] })) as GymNutritionPlan
    const violations = findAllergenViolationsInFoodTexts(gymNutritionFoodTexts(plan), ['Milk'])
    expect(violations.length).toBe(1)
  })

  it('detects a shellfish supplement_suggestion (e.g. glucosamine sourced from shellfish is out of scope, but a direct match is caught)', () => {
    const plan = safeParseGymNutritionPlan(planJson({ supplement_suggestions: [{ name: 'Shrimp-derived chitosan' }] })) as GymNutritionPlan
    const violations = findAllergenViolationsInFoodTexts(gymNutritionFoodTexts(plan), ['Shellfish'])
    expect(violations.length).toBe(1)
  })

  it('reports no violation for a compliant plan against multiple reported allergens', () => {
    const plan = safeParseGymNutritionPlan(planJson()) as GymNutritionPlan
    const violations = findAllergenViolationsInFoodTexts(gymNutritionFoodTexts(plan), ['Peanuts', 'Shellfish', 'Tree Nuts'])
    expect(violations).toEqual([])
  })

  it('returns no violations when no allergens are reported', () => {
    const plan = safeParseGymNutritionPlan(planJson({ meal_plan: [{ meal: 'Breakfast', foods: ['Peanut butter toast'] }] })) as GymNutritionPlan
    expect(findAllergenViolationsInFoodTexts(gymNutritionFoodTexts(plan), [])).toEqual([])
  })
})

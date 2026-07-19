import { describe, it, expect } from 'vitest'
import { findAllergenViolations } from '@/lib/individual/safetyCheck'
import type { IndividualNutritionPlan } from '@/lib/individual/planSchema'

function planWithFoods(foods: string[], altFoods: string[] = []): IndividualNutritionPlan {
  return {
    format: 'individual_v1',
    goal: 'fat_loss',
    daily_calories_target: 2000,
    protein_g_target: 150,
    carbs_g_target: 180,
    fats_g_target: 60,
    overview: 'test plan',
    is_estimate: true,
    days: [
      {
        day: 'default',
        meals: [
          {
            meal: 'Breakfast',
            items: foods.map(food => ({ food })),
            alternatives: altFoods.length ? [altFoods.map(food => ({ food }))] : undefined,
            dietary_tags: [],
          },
        ],
      },
    ],
  }
}

describe('findAllergenViolations — Phase 3 Part 9/15 deterministic allergen backstop', () => {
  it('finds no violations when allergens list is empty', () => {
    expect(findAllergenViolations(planWithFoods(['Peanut butter toast']), [])).toEqual([])
  })

  it('detects a direct allergen match in a main item', () => {
    const violations = findAllergenViolations(planWithFoods(['Peanut butter toast']), ['Peanuts'])
    expect(violations.length).toBe(1)
    expect(violations[0].allergen).toBe('Peanuts')
  })

  it('detects a match hidden inside an alternative option', () => {
    const violations = findAllergenViolations(planWithFoods(['Oats with fruit'], ['Milk smoothie']), ['Milk'])
    expect(violations.length).toBe(1)
  })

  it('detects dairy-derived foods under the "Milk" allergen (paneer, curd, ghee)', () => {
    const violations = findAllergenViolations(planWithFoods(['Paneer tikka']), ['Milk'])
    expect(violations.length).toBe(1)
  })

  it('does not false-positive on unrelated foods', () => {
    const violations = findAllergenViolations(planWithFoods(['Grilled chicken', 'Brown rice', 'Steamed broccoli']), ['Peanuts', 'Shellfish', 'Milk'])
    expect(violations).toEqual([])
  })

  it('avoids the "eggplant" false positive for the "Eggs" allergen (word-boundary match)', () => {
    const violations = findAllergenViolations(planWithFoods(['Roasted eggplant curry']), ['Eggs'])
    expect(violations).toEqual([])
  })

  it('still catches a genuine egg dish', () => {
    const violations = findAllergenViolations(planWithFoods(['Boiled eggs']), ['Eggs'])
    expect(violations.length).toBe(1)
  })

  it('reports multiple distinct allergen violations independently', () => {
    const violations = findAllergenViolations(planWithFoods(['Peanut satay', 'Shrimp curry']), ['Peanuts', 'Shellfish', 'Milk'])
    const flagged = violations.map(v => v.allergen)
    expect(flagged).toContain('Peanuts')
    expect(flagged).toContain('Shellfish')
    expect(flagged).not.toContain('Milk')
  })
})

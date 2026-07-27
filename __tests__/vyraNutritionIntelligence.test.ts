import { describe, it, expect } from 'vitest'
import {
  summarizeIndividualNutritionPlan, summarizeGymNutritionPlan, serializeNutritionSummary,
} from '@/lib/vyra/nutritionIntelligence'
import type { IndividualNutritionPlan } from '@/lib/individual/planSchema'
import type { GymNutritionPlan } from '@/lib/gym/planSchema'

function individualPlan(): IndividualNutritionPlan {
  return {
    format: 'individual_v1', goal: 'fat_loss', daily_calories_target: 2000,
    protein_g_target: 150, carbs_g_target: 200, fats_g_target: 60,
    overview: 'Balanced macros for fat loss.', is_estimate: true,
    days: [
      { day: 'default', meals: [{ meal: 'Breakfast', items: [{ food: 'Oats', quantity: '1 cup' }], dietary_tags: [] }] },
      { day: 'monday', meals: [{ meal: 'Breakfast', items: [{ food: 'Idli' }], dietary_tags: [] }], day_constraint_note: 'no eggs on Monday' },
    ],
  }
}

// Phase 3C Part 11 — nutrition intelligence: one shared summary shape for
// both products, never fabricating a macro/meal the plan data doesn't have.
describe('summarizeIndividualNutritionPlan', () => {
  it('no plan on file — hasPlan false, nothing fabricated', () => {
    const summary = summarizeIndividualNutritionPlan(null)
    expect(summary.hasPlan).toBe(false)
    expect(summary.meals).toEqual([])
  })

  it('extracts real macros and the default day\'s meals', () => {
    const summary = summarizeIndividualNutritionPlan(individualPlan())
    expect(summary.hasPlan).toBe(true)
    expect(summary.calorieTarget).toBe(2000)
    expect(summary.proteinG).toBe(150)
    expect(summary.dayLabel).toBe('default')
    expect(summary.meals).toHaveLength(1)
    expect(summary.meals[0].items).toEqual(['Oats (1 cup)'])
  })

  it('honours a day override when the plan has a day-specific entry', () => {
    const summary = summarizeIndividualNutritionPlan(individualPlan(), 'monday')
    expect(summary.dayLabel).toBe('monday')
    expect(summary.meals[0].items).toEqual(['Idli'])
  })
})

describe('summarizeGymNutritionPlan', () => {
  it('no plan on file — hasPlan false, nothing fabricated', () => {
    const summary = summarizeGymNutritionPlan(null)
    expect(summary.hasPlan).toBe(false)
  })

  it('extracts real macros and meals from a parsed Gym plan', () => {
    const plan: GymNutritionPlan = {
      daily_calories: 2200, protein_g: 160, carbs_g: 220, fats_g: 70,
      overview: 'High protein plan.',
      meal_plan: [{ meal: 'Dinner', time: '8 PM', foods: ['Chicken breast', 'Rice'] }],
    }
    const summary = summarizeGymNutritionPlan(plan)
    expect(summary.hasPlan).toBe(true)
    expect(summary.calorieTarget).toBe(2200)
    expect(summary.meals[0]).toEqual({ meal: 'Dinner', time: '8 PM', items: ['Chicken breast', 'Rice'] })
  })

  it('missing macro fields stay null, never invented', () => {
    const plan: GymNutritionPlan = { overview: 'Free text only, no macros given.' }
    const summary = summarizeGymNutritionPlan(plan)
    expect(summary.calorieTarget).toBeNull()
    expect(summary.proteinG).toBeNull()
  })
})

describe('serializeNutritionSummary', () => {
  it('states no plan rather than fabricating one', () => {
    expect(serializeNutritionSummary(summarizeIndividualNutritionPlan(null))).toContain('No nutrition plan on file')
  })

  it('renders actual meal contents for "what should I eat" questions', () => {
    const text = serializeNutritionSummary(summarizeIndividualNutritionPlan(individualPlan()))
    expect(text).toContain('2000 kcal')
    expect(text).toContain('Breakfast')
    expect(text).toContain('Oats (1 cup)')
  })

  it('never crashes on a plan with no meal structure', () => {
    const plan: GymNutritionPlan = { daily_calories: 2000 }
    expect(() => serializeNutritionSummary(summarizeGymNutritionPlan(plan))).not.toThrow()
  })
})

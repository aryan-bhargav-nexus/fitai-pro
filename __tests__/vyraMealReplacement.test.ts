import { describe, it, expect } from 'vitest'
import { makeFakeSupabase, type FakeDB } from './testUtils'
import { applyMealReplacementMutation, type MealReplacementProposal } from '@/lib/individual/vyraMutations'
import type { IndividualNutritionPlan } from '@/lib/individual/planSchema'

function nutritionPlan(): IndividualNutritionPlan {
  return {
    format: 'individual_v1', goal: 'fat_loss', daily_calories_target: 2000, protein_g_target: 150,
    carbs_g_target: 180, fats_g_target: 60, overview: 'test', is_estimate: true,
    days: [{
      day: 'default',
      meals: [
        { meal: 'Breakfast', time: '8:00 AM', items: [{ food: 'Oats with milk', calories: 300 }], dietary_tags: [] },
        { meal: 'Lunch', time: '1:00 PM', items: [{ food: 'Rice and dal', calories: 500 }], dietary_tags: [] },
      ],
    }],
  }
}

function mealProposal(overrides: Partial<MealReplacementProposal> = {}): MealReplacementProposal {
  return {
    type: 'replace_meal',
    day: 'default',
    previousMeal: { meal: 'Breakfast', time: '8:00 AM', items: [{ food: 'Oats with milk', calories: 300 }], dietary_tags: [] },
    newMeal: { meal: 'Breakfast', time: '8:00 AM', items: [{ food: 'Poha', calories: 300 }, { food: 'Boiled sprouts', calories: 80 }], dietary_tags: ['vegetarian'] },
    reason: 'A full breakfast swap, matched to your dietary preference and similar calories and macros.',
    ...overrides,
  }
}

describe('Scenario C — whole-meal replacement ("I don\'t like this breakfast")', () => {
  it('replaces exactly the targeted meal, leaves other meals untouched, and records a full audit trail', async () => {
    const db: FakeDB = { plans: [{ id: 'p1', member_id: 'm1', nutrition_plan: JSON.stringify(nutritionPlan()), is_current: true }] }
    const supabase = makeFakeSupabase(db) as never

    const result = await applyMealReplacementMutation(supabase, 'm1', 'p1', mealProposal(), [])
    expect(result.ok).toBe(true)

    const updated = JSON.parse(db.plans![0].nutrition_plan as string) as IndividualNutritionPlan
    const breakfast = updated.days[0].meals.find(m => m.meal === 'Breakfast')!
    expect(breakfast.items.map(i => i.food)).toEqual(['Poha', 'Boiled sprouts'])

    // Lunch is completely untouched.
    const lunch = updated.days[0].meals.find(m => m.meal === 'Lunch')!
    expect(lunch.items[0].food).toBe('Rice and dal')

    expect(updated.format).toBe('individual_v1') // full plan still validates

    expect(db.vyra_plan_edits).toHaveLength(1)
    expect(db.vyra_plan_edits![0]).toMatchObject({ change_type: 'replace_meal', member_id: 'm1', plan_id: 'p1' })
    expect(db.plan_versions).toHaveLength(1)
  })

  it('rejects a replacement meal that would introduce a reported allergen', async () => {
    const original = nutritionPlan()
    const db: FakeDB = { plans: [{ id: 'p1', member_id: 'm1', nutrition_plan: JSON.stringify(original), is_current: true }] }
    const supabase = makeFakeSupabase(db) as never

    const unsafeProposal = mealProposal({
      newMeal: { meal: 'Breakfast', items: [{ food: 'Peanut butter toast', calories: 300 }], dietary_tags: [] },
    })

    const result = await applyMealReplacementMutation(supabase, 'm1', 'p1', unsafeProposal, ['Peanuts'])
    expect(result.ok).toBe(false)
    expect(db.plans![0].nutrition_plan).toBe(JSON.stringify(original))
  })
})

describe('Scenario D — cross-user whole-meal mutation', () => {
  it('is rejected, and the victim\'s plan is left completely unchanged', async () => {
    const original = nutritionPlan()
    const db: FakeDB = { plans: [{ id: 'p1', member_id: 'victim', nutrition_plan: JSON.stringify(original), is_current: true }] }
    const supabase = makeFakeSupabase(db) as never

    const result = await applyMealReplacementMutation(supabase, 'attacker', 'p1', mealProposal(), [])
    expect(result.ok).toBe(false)
    expect(db.plans![0].nutrition_plan).toBe(JSON.stringify(original))
    expect(db.vyra_plan_edits ?? []).toHaveLength(0)
  })
})

describe('Scenario E — stale meal target', () => {
  it('is rejected when the targeted meal no longer exists in the current plan', async () => {
    const changedPlan = nutritionPlan()
    changedPlan.days[0].meals = changedPlan.days[0].meals.filter(m => m.meal !== 'Breakfast') // Breakfast already removed/renamed
    const db: FakeDB = { plans: [{ id: 'p1', member_id: 'm1', nutrition_plan: JSON.stringify(changedPlan), is_current: true }] }
    const supabase = makeFakeSupabase(db) as never

    const result = await applyMealReplacementMutation(supabase, 'm1', 'p1', mealProposal(), [])
    expect(result.ok).toBe(false)
    expect(result.error).toMatch(/no longer part of your plan/i)
  })
})

// Phase 3D hardening — this mutation type previously updated by `.eq('id',
// planId)` alone (no is_current re-check on the write itself), unlike
// applyWorkoutMutation/applyNutritionMutation. Same race, same fix, same
// regression coverage now.
describe('Scenario G — plan stops being current between read and write (Phase 3D hardening)', () => {
  it('does not silently write to a plan that stopped being current between read and write', async () => {
    const original = nutritionPlan()
    const db: FakeDB = { plans: [{ id: 'p1', member_id: 'm1', nutrition_plan: JSON.stringify(original), is_current: true }] }
    let plansFromCalls = 0
    const racySupabase = {
      from(table: string) {
        if (table === 'plans') {
          plansFromCalls++
          if (plansFromCalls === 2) db.plans![0].is_current = false
        }
        return makeFakeSupabase(db).from(table)
      },
    }

    const result = await applyMealReplacementMutation(racySupabase as never, 'm1', 'p1', mealProposal(), [])
    expect(result.ok).toBe(false)
    expect(result.error).toMatch(/updated elsewhere/i)
    expect(db.plans![0].nutrition_plan).toBe(JSON.stringify(original))
    expect(db.plan_versions ?? []).toHaveLength(0)
  })
})

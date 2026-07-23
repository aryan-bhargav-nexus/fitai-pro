import { describe, it, expect } from 'vitest'
import { makeFakeSupabase, type FakeDB } from './testUtils'
import { applyNutritionMutation, type NutritionMutationProposal } from '@/lib/individual/vyraMutations'
import type { IndividualNutritionPlan } from '@/lib/individual/planSchema'

function nutritionPlan(): IndividualNutritionPlan {
  return {
    format: 'individual_v1', goal: 'fat_loss', daily_calories_target: 2000, protein_g_target: 150,
    carbs_g_target: 180, fats_g_target: 60, overview: 'test', is_estimate: true,
    days: [{
      day: 'default',
      meals: [{ meal: 'Breakfast', time: '8:00 AM', items: [{ food: 'Oats with milk', calories: 300 }], dietary_tags: ['vegetarian'] }],
    }],
  }
}

function replaceProposal(replacementFood: string): NutritionMutationProposal {
  return {
    type: 'replace_meal_item', day: 'default', meal: 'Breakfast',
    previous: { food: 'Oats with milk', calories: 300 },
    replacement: { food: replacementFood, calories: 300 },
    reason: 'test reason',
  }
}

describe('applyNutritionMutation — Phase 4 Part 10/11/25', () => {
  it('applies a valid, confirmed replacement', async () => {
    const db: FakeDB = { plans: [{ id: 'p1', member_id: 'm1', nutrition_plan: JSON.stringify(nutritionPlan()), is_current: true }] }
    const supabase = makeFakeSupabase(db) as never
    const proposal = replaceProposal('Poha')

    const result = await applyNutritionMutation(supabase, 'm1', 'p1', proposal, [])
    expect(result.ok).toBe(true)
    const updated = JSON.parse(db.plans![0].nutrition_plan as string) as IndividualNutritionPlan
    expect(updated.days[0].meals[0].items[0].food).toBe('Poha')

    expect(db.vyra_plan_edits).toHaveLength(1)
    expect(db.vyra_plan_edits![0]).toMatchObject({ change_type: 'replace_meal_item', source: 'vyra' })
  })

  it('rejects a replacement that would introduce a reported allergen — Phase 4 Part 11, reject rather than proceed on ambiguity', async () => {
    const db: FakeDB = { plans: [{ id: 'p1', member_id: 'm1', nutrition_plan: JSON.stringify(nutritionPlan()), is_current: true }] }
    const supabase = makeFakeSupabase(db) as never
    const proposal = replaceProposal('Peanut butter toast')

    const result = await applyNutritionMutation(supabase, 'm1', 'p1', proposal, ['Peanuts'])
    expect(result.ok).toBe(false)
    expect(result.error).toMatch(/allergen/i)
    // The plan must be completely unchanged on rejection — no partial write.
    expect(db.plans![0].nutrition_plan).toBe(JSON.stringify(nutritionPlan()))
  })

  it('allows a replacement that does not touch any reported allergen', async () => {
    const db: FakeDB = { plans: [{ id: 'p1', member_id: 'm1', nutrition_plan: JSON.stringify(nutritionPlan()), is_current: true }] }
    const supabase = makeFakeSupabase(db) as never
    const proposal = replaceProposal('Idli with sambar')

    const result = await applyNutritionMutation(supabase, 'm1', 'p1', proposal, ['Peanuts', 'Shellfish'])
    expect(result.ok).toBe(true)
  })

  it('rejects a mutation targeting a plan owned by a different member', async () => {
    const db: FakeDB = { plans: [{ id: 'p1', member_id: 'victim', nutrition_plan: JSON.stringify(nutritionPlan()), is_current: true }] }
    const supabase = makeFakeSupabase(db) as never
    const result = await applyNutritionMutation(supabase, 'attacker', 'p1', replaceProposal('Poha'), [])
    expect(result.ok).toBe(false)
    expect(db.plans![0].nutrition_plan).toBe(JSON.stringify(nutritionPlan()))
  })

  it('rejects when the targeted food item is no longer present', async () => {
    const changedPlan = nutritionPlan()
    changedPlan.days[0].meals[0].items[0].food = 'Already changed food'
    const db: FakeDB = { plans: [{ id: 'p1', member_id: 'm1', nutrition_plan: JSON.stringify(changedPlan), is_current: true }] }
    const supabase = makeFakeSupabase(db) as never
    const result = await applyNutritionMutation(supabase, 'm1', 'p1', replaceProposal('Poha'), [])
    expect(result.ok).toBe(false)
    expect(result.error).toMatch(/no longer part of your plan/i)
  })

  // Phase 2 Part 14 — same race as applyWorkoutMutation: the plan stops
  // being current between this mutation's read and its write.
  it('does not silently write to a plan that stopped being current between read and write', async () => {
    const db: FakeDB = { plans: [{ id: 'p1', member_id: 'm1', nutrition_plan: JSON.stringify(nutritionPlan()), is_current: true }] }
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

    const result = await applyNutritionMutation(racySupabase as never, 'm1', 'p1', replaceProposal('Poha'), [])
    expect(result.ok).toBe(false)
    expect(result.error).toMatch(/updated elsewhere/i)
    expect(db.plans![0].nutrition_plan).toBe(JSON.stringify(nutritionPlan()))
    expect(db.plan_versions ?? []).toHaveLength(0)
  })
})

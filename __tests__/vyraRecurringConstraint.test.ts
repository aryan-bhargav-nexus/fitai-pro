import { describe, it, expect } from 'vitest'
import { makeFakeSupabase, type FakeDB } from './testUtils'
import {
  applyRecurringConstraintMutation, applyRecurringConstraintAndRemember, type RecurringConstraintProposal,
} from '@/lib/individual/vyraMutations'
import type { IndividualNutritionPlan } from '@/lib/individual/planSchema'

function nutritionPlan(): IndividualNutritionPlan {
  return {
    format: 'individual_v1', goal: 'muscle_gain', daily_calories_target: 2500, protein_g_target: 180,
    carbs_g_target: 250, fats_g_target: 70, overview: 'test', is_estimate: true,
    days: [{
      day: 'default',
      meals: [
        { meal: 'Lunch', time: '1:00 PM', items: [{ food: 'Chicken curry', calories: 500 }], dietary_tags: [] },
        { meal: 'Dinner', time: '8:00 PM', items: [{ food: 'Grilled fish', calories: 450 }], dietary_tags: [] },
      ],
    }],
  }
}

function proposal(overrides: Partial<RecurringConstraintProposal> = {}): RecurringConstraintProposal {
  return {
    type: 'add_recurring_dietary_constraint',
    day: 'monday',
    constraint: 'No non-veg on Mondays',
    changes: [
      { meal: 'Lunch', previous: { food: 'Chicken curry', calories: 500 }, replacement: { food: 'Paneer curry', calories: 500 } },
      { meal: 'Dinner', previous: { food: 'Grilled fish', calories: 450 }, replacement: { food: 'Dal makhani', calories: 450 } },
    ],
    reason: 'You told VYRA: "No non-veg on Mondays". This updates every Monday meal that conflicted with it.',
    ...overrides,
  }
}

describe('Scenario A — "I don\'t eat non-veg on Mondays", two conflicting meals', () => {
  it('identifies and replaces both affected meals, validates, and records full audit history', async () => {
    const db: FakeDB = { plans: [{ id: 'p1', member_id: 'm1', nutrition_plan: JSON.stringify(nutritionPlan()), is_current: true }] }
    const supabase = makeFakeSupabase(db) as never

    const result = await applyRecurringConstraintMutation(supabase, 'm1', 'p1', proposal(), [])
    expect(result.ok).toBe(true)

    const updated = JSON.parse(db.plans![0].nutrition_plan as string) as IndividualNutritionPlan
    const monday = updated.days.find(d => d.day === 'monday')
    expect(monday).toBeDefined()
    expect(monday!.meals.find(m => m.meal === 'Lunch')!.items[0].food).toBe('Paneer curry')
    expect(monday!.meals.find(m => m.meal === 'Dinner')!.items[0].food).toBe('Dal makhani')
    expect(monday!.day_constraint_note).toBe('No non-veg on Mondays')
    expect(updated.recurring_constraints).toEqual([{ day: 'monday', constraint: 'No non-veg on Mondays' }])

    // The 'default' day (every other day of the week) is untouched.
    const defaultDay = updated.days.find(d => d.day === 'default')!
    expect(defaultDay.meals.find(m => m.meal === 'Lunch')!.items[0].food).toBe('Chicken curry')

    // Full plan still validates as a whole (already implied by successful
    // apply, since applyRecurringConstraintMutation schema-validates before
    // writing — re-asserted here for the record).
    expect(updated.format).toBe('individual_v1')

    expect(db.vyra_plan_edits).toHaveLength(2)
    expect(db.plan_versions).toHaveLength(1)
    const versionId = db.plan_versions![0].id
    expect(db.vyra_plan_edits!.every(e => e.plan_version_id === versionId)).toBe(true)
  })

  it('is idempotent — applying the identical constraint twice does not duplicate the Monday entry', async () => {
    const db: FakeDB = { plans: [{ id: 'p1', member_id: 'm1', nutrition_plan: JSON.stringify(nutritionPlan()), is_current: true }] }
    const supabase = makeFakeSupabase(db) as never

    await applyRecurringConstraintMutation(supabase, 'm1', 'p1', proposal(), [])
    const afterFirst = JSON.parse(db.plans![0].nutrition_plan as string) as IndividualNutritionPlan
    expect(afterFirst.days.filter(d => d.day === 'monday')).toHaveLength(1)

    // Re-apply against the now-Monday-aware plan — since Lunch/Dinner are
    // already the replacements, target lookup against the CURRENT plan
    // would fail for the old previous_food; simulate the more realistic
    // "same constraint stated again" by re-deriving proposal targets from
    // the plan as it stands now (Monday's current items).
    const secondProposal = proposal({
      changes: [
        { meal: 'Lunch', previous: { food: 'Paneer curry', calories: 500 }, replacement: { food: 'Paneer curry', calories: 500 } },
        { meal: 'Dinner', previous: { food: 'Dal makhani', calories: 450 }, replacement: { food: 'Dal makhani', calories: 450 } },
      ],
    })
    const result = await applyRecurringConstraintMutation(supabase, 'm1', 'p1', secondProposal, [])
    expect(result.ok).toBe(true)

    const afterSecond = JSON.parse(db.plans![0].nutrition_plan as string) as IndividualNutritionPlan
    expect(afterSecond.days.filter(d => d.day === 'monday')).toHaveLength(1) // still exactly one Monday entry, not two
  })
})

describe('Scenario B — one proposed Monday replacement violates an allergy', () => {
  it('rejects the entire operation atomically — zero meal changes, no partial write', async () => {
    const original = nutritionPlan()
    const db: FakeDB = { plans: [{ id: 'p1', member_id: 'm1', nutrition_plan: JSON.stringify(original), is_current: true }] }
    const supabase = makeFakeSupabase(db) as never

    const unsafeProposal = proposal({
      changes: [
        { meal: 'Lunch', previous: { food: 'Chicken curry', calories: 500 }, replacement: { food: 'Peanut curry', calories: 500 } },
        { meal: 'Dinner', previous: { food: 'Grilled fish', calories: 450 }, replacement: { food: 'Dal makhani', calories: 450 } },
      ],
    })

    const result = await applyRecurringConstraintMutation(supabase, 'm1', 'p1', unsafeProposal, ['Peanuts'])
    expect(result.ok).toBe(false)
    expect(result.error).toMatch(/allergen/i)

    // Zero changes — including the Dinner change that would otherwise have
    // been perfectly safe on its own. Atomicity means the whole batch fails
    // together, never a partial application.
    expect(db.plans![0].nutrition_plan).toBe(JSON.stringify(original))
    expect(db.vyra_plan_edits ?? []).toHaveLength(0)
    expect(db.plan_versions ?? []).toHaveLength(0)
  })

  it('never stores durable memory when the underlying plan mutation is rejected', async () => {
    const original = nutritionPlan()
    const db: FakeDB = { plans: [{ id: 'p1', member_id: 'm1', nutrition_plan: JSON.stringify(original), is_current: true }] }
    const supabase = makeFakeSupabase(db) as never

    const unsafeProposal = proposal({
      changes: [{ meal: 'Lunch', previous: { food: 'Chicken curry', calories: 500 }, replacement: { food: 'Peanut curry', calories: 500 } }],
    })

    const result = await applyRecurringConstraintAndRemember(
      supabase, 'm1', 'p1', unsafeProposal, ['Peanuts'],
      { memoryType: 'dietary_constraint', memoryKey: 'monday_non_veg', memoryValue: 'No non-veg on Mondays' },
    )
    expect(result.ok).toBe(false)
    expect(result.planUpdated).toBe(false)
    expect(result.memorySaved).toBe(false)
    expect(db.vyra_memory ?? []).toHaveLength(0)
    expect(db.plans![0].nutrition_plan).toBe(JSON.stringify(original))
  })
})

// Phase 3D hardening — same race/fix as vyraMealReplacement.test.ts's
// Scenario G: this mutation type previously updated by `.eq('id', planId)`
// alone, with no is_current re-check on the write itself.
describe('Scenario G2 — plan stops being current between read and write (Phase 3D hardening)', () => {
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

    const result = await applyRecurringConstraintMutation(racySupabase as never, 'm1', 'p1', proposal(), [])
    expect(result.ok).toBe(false)
    expect(result.error).toMatch(/updated elsewhere/i)
    expect(db.plans![0].nutrition_plan).toBe(JSON.stringify(original))
    expect(db.plan_versions ?? []).toHaveLength(0)
  })
})

describe('Scenario F — plan mutation succeeds but the memory write fails', () => {
  it('keeps the successful plan update, reports the memory failure honestly, never claims false success', async () => {
    const db: FakeDB = { plans: [{ id: 'p1', member_id: 'm1', nutrition_plan: JSON.stringify(nutritionPlan()), is_current: true }] }
    // Transaction/compensation strategy under test (documented in
    // vyraMutations.ts): plan-write-then-memory-write, in that fixed order.
    // If the plan write fails, memory is never attempted (Scenario B). If
    // the plan write succeeds but the SECOND, independent memory write
    // fails, the already-valid plan change is kept (rolling back a
    // successful, safety-checked write over a secondary failure would be a
    // worse outcome) — the caller is told exactly that via `warning` rather
    // than a response that silently claims full success.
    const supabase = makeFakeSupabase(db, { failOn: { table: 'vyra_memory', op: 'insert', error: { message: 'simulated write failure' } } }) as never

    const result = await applyRecurringConstraintAndRemember(
      supabase, 'm1', 'p1', proposal(), [],
      { memoryType: 'dietary_constraint', memoryKey: 'monday_non_veg', memoryValue: 'No non-veg on Mondays' },
    )

    expect(result.ok).toBe(true)
    expect(result.planUpdated).toBe(true)
    expect(result.memorySaved).toBe(false)
    expect(result.warning).toBeTruthy()

    // The plan itself really was updated — this is the load-bearing
    // assertion for the chosen compensation strategy.
    const updated = JSON.parse(db.plans![0].nutrition_plan as string) as IndividualNutritionPlan
    expect(updated.days.find(d => d.day === 'monday')!.meals.find(m => m.meal === 'Lunch')!.items[0].food).toBe('Paneer curry')

    // No durable memory row exists — the failure was real, not swallowed.
    expect((db.vyra_memory ?? []).filter(r => r.status === 'active')).toHaveLength(0)
  })
})

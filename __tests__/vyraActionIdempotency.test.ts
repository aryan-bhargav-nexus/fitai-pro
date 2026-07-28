import { describe, it, expect } from 'vitest'
import { makeFakeSupabase, type FakeDB } from './testUtils'
import { executeVyraAction } from '@/lib/vyra/actions/executor'
import type { VyraActionRequest } from '@/lib/vyra/actions/types'
import type { WorkoutMutationProposal, RecurringConstraintProposal } from '@/lib/individual/vyraMutations'
import type { IndividualWorkoutPlan, IndividualNutritionPlan } from '@/lib/individual/planSchema'

function exercise(id: string, name: string, equipment: string[] = ['dumbbells']) {
  return {
    exercise_id: id, name, sets: 3, reps: '8-10', rest_seconds: 90, effort: 'RPE 7-8',
    progression: 'Add reps before load.', intent: 'Primary movement.', equipment, movement_pattern: 'squat',
  }
}

function workoutPlan(): IndividualWorkoutPlan {
  return {
    format: 'individual_v1', plan_name: 'Test Plan', goal: 'fat_loss', duration_weeks: 4,
    training_days_per_week: 1, session_duration_minutes: 45,
    days: [{
      day: 'Day 1', focus: 'Full body', warmup: 'warm', cooldown: 'cool',
      split_a: [exercise('hack_squat', 'Hack Squat', ['hack_squat_machine'])],
      split_b: [exercise('hack_squat', 'Hack Squat', ['hack_squat_machine'])],
    }],
    block_summary: { split_a_focus: 'base', split_b_focus: 'progress', progression_note: 'note' },
  }
}

function workoutProposal(): WorkoutMutationProposal {
  return {
    type: 'replace_exercise', day: 'Day 1', split: 'split_a',
    previous: exercise('hack_squat', 'Hack Squat', ['hack_squat_machine']),
    replacement: exercise('bw_squat', 'Bodyweight Squat', ['bodyweight']),
    reason: 'test reason',
  }
}

function nutritionPlan(): IndividualNutritionPlan {
  return {
    format: 'individual_v1', goal: 'muscle_gain', daily_calories_target: 2500, protein_g_target: 180,
    carbs_g_target: 250, fats_g_target: 70, overview: 'test', is_estimate: true,
    days: [{ day: 'default', meals: [{ meal: 'Lunch', time: '1:00 PM', items: [{ food: 'Chicken curry', calories: 500 }], dietary_tags: [] }] }],
  }
}

function recurringProposal(): RecurringConstraintProposal {
  return {
    type: 'add_recurring_dietary_constraint', day: 'monday', constraint: 'No non-veg on Mondays',
    changes: [{ meal: 'Lunch', previous: { food: 'Chicken curry', calories: 500 }, replacement: { food: 'Paneer curry', calories: 500 } }],
    reason: 'test',
  }
}

const ACTION_ID = '00000000-0000-4000-8000-0000000000a1'
// Real plans.id is a Postgres uuid column; PlanEditedPayload validates
// plan_id as z.string().uuid() accordingly, so fixtures must match.
const PLAN_ID = '00000000-0000-4000-8000-0000000000b1'

describe('executeVyraAction idempotency — Phase 3D Part 9/10', () => {
  it('confirming once applies exactly one write, one plan_versions row, one member_events row', async () => {
    const db: FakeDB = { plans: [{ id: PLAN_ID, member_id: 'm1', workout_plan: JSON.stringify(workoutPlan()), is_current: true }] }
    const supabase = makeFakeSupabase(db, { uniqueKeys: { member_events: 'idempotency_key', vyra_action_locks: 'action_id' } }) as never
    const request: VyraActionRequest = {
      actionType: 'workout.replace_exercise', actionId: ACTION_ID, product: 'individual',
      memberId: 'm1', planId: PLAN_ID, proposal: workoutProposal(),
    }

    const result = await executeVyraAction(supabase, request, null)
    expect(result.success).toBe(true)
    expect(result.alreadyApplied).toBeFalsy()
    expect(db.plan_versions).toHaveLength(1)
    expect(db.member_events).toHaveLength(1)
    expect(db.member_events![0]).toMatchObject({ event_type: 'plan.edited', source: 'vyra-mutation' })
  })

  it('confirming the same actionId twice is a no-op the second time — no second write, no duplicate audit rows', async () => {
    const db: FakeDB = { plans: [{ id: PLAN_ID, member_id: 'm1', workout_plan: JSON.stringify(workoutPlan()), is_current: true }] }
    const supabase = makeFakeSupabase(db, { uniqueKeys: { member_events: 'idempotency_key', vyra_action_locks: 'action_id' } }) as never
    const request: VyraActionRequest = {
      actionType: 'workout.replace_exercise', actionId: ACTION_ID, product: 'individual',
      memberId: 'm1', planId: PLAN_ID, proposal: workoutProposal(),
    }

    const first = await executeVyraAction(supabase, request, null)
    expect(first.success).toBe(true)
    const planAfterFirst = db.plans![0].workout_plan

    const second = await executeVyraAction(supabase, request, null)
    expect(second.success).toBe(true)
    expect(second.alreadyApplied).toBe(true)

    // No second write: the plan content is byte-identical to right after the
    // first call (not merely "still valid" — genuinely untouched).
    expect(db.plans![0].workout_plan).toBe(planAfterFirst)
    expect(db.plan_versions).toHaveLength(1)
    expect(db.vyra_plan_edits).toHaveLength(1)
    expect(db.member_events).toHaveLength(1)
  })

  it('a different actionId for the same proposal content is treated as a genuinely new action', async () => {
    const db: FakeDB = { plans: [{ id: PLAN_ID, member_id: 'm1', workout_plan: JSON.stringify(workoutPlan()), is_current: true }] }
    const supabase = makeFakeSupabase(db, { uniqueKeys: { member_events: 'idempotency_key', vyra_action_locks: 'action_id' } }) as never
    const first = await executeVyraAction(supabase, {
      actionType: 'workout.replace_exercise', actionId: ACTION_ID, product: 'individual',
      memberId: 'm1', planId: PLAN_ID, proposal: workoutProposal(),
    }, null)
    expect(first.success).toBe(true)

    // Re-target split_b (untouched by the first change) with a fresh actionId.
    const secondProposal: WorkoutMutationProposal = { ...workoutProposal(), split: 'split_b' }
    const second = await executeVyraAction(supabase, {
      actionType: 'workout.replace_exercise', actionId: '00000000-0000-4000-8000-0000000000a2', product: 'individual',
      memberId: 'm1', planId: PLAN_ID, proposal: secondProposal,
    }, null)
    expect(second.success).toBe(true)
    expect(second.alreadyApplied).toBeFalsy()
    expect(db.plan_versions).toHaveLength(2)
    expect(db.member_events).toHaveLength(2)
  })

  it('idempotency also protects the batch recurring-constraint action, not just single-item ones', async () => {
    const db: FakeDB = { plans: [{ id: PLAN_ID, member_id: 'm1', nutrition_plan: JSON.stringify(nutritionPlan()), is_current: true }] }
    const supabase = makeFakeSupabase(db, { uniqueKeys: { member_events: 'idempotency_key', vyra_action_locks: 'action_id' } }) as never
    const request: VyraActionRequest = {
      actionType: 'nutrition.add_recurring_constraint', actionId: ACTION_ID, product: 'individual',
      memberId: 'm1', planId: PLAN_ID, proposal: recurringProposal(), allergens: [],
      memory: { memoryType: 'dietary_constraint', memoryKey: 'monday_non_veg', memoryValue: 'No non-veg on Mondays' },
    }

    const first = await executeVyraAction(supabase, request, null)
    expect(first.success).toBe(true)
    expect(db.vyra_memory ?? []).toHaveLength(1)

    const second = await executeVyraAction(supabase, request, null)
    expect(second.success).toBe(true)
    expect(second.alreadyApplied).toBe(true)
    // The durable memory write is not re-attempted on the short-circuited path.
    expect((db.vyra_memory ?? []).filter(r => r.status === 'active')).toHaveLength(1)
  })
})

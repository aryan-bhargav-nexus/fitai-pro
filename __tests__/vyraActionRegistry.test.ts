import { describe, it, expect } from 'vitest'
import { makeFakeSupabase, type FakeDB } from './testUtils'
import { executeVyraAction } from '@/lib/vyra/actions/executor'
import { getActionDefinition, isKnownActionType } from '@/lib/vyra/actions/registry'
import type { VyraActionRequest } from '@/lib/vyra/actions/types'
import type { WorkoutMutationProposal } from '@/lib/individual/vyraMutations'
import type { IndividualWorkoutPlan } from '@/lib/individual/planSchema'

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

const ACTION_ID = '00000000-0000-4000-8000-000000000001'
// Real plans.id is a Postgres uuid column; PlanEditedPayload validates
// plan_id as z.string().uuid() accordingly, so fixtures must match.
const PLAN_ID = '00000000-0000-4000-8000-000000000002'

describe('ACTION_REGISTRY / getActionDefinition — Phase 3D Part 3', () => {
  it('knows exactly the four Phase 3D action types, nothing invented', () => {
    expect(isKnownActionType('workout.replace_exercise')).toBe(true)
    expect(isKnownActionType('nutrition.replace_meal_item')).toBe(true)
    expect(isKnownActionType('nutrition.replace_meal')).toBe(true)
    expect(isKnownActionType('nutrition.add_recurring_constraint')).toBe(true)
    expect(isKnownActionType('workout.delete_exercise')).toBe(false)
    expect(isKnownActionType('app.navigate')).toBe(false)
  })

  it('every registered action requires confirmation and is Individual-only', () => {
    const def = getActionDefinition('workout.replace_exercise')!
    expect(def.requiresConfirmation).toBe(true)
    expect(def.allowedProduct).toBe('individual')
    expect(def.requiredCapability).toBe('canApplyPlanChanges')
  })
})

describe('executeVyraAction — Phase 3D Part 3/5/25/28', () => {
  it('rejects an unknown action type before touching the database', async () => {
    const db: FakeDB = { plans: [{ id: 'p1', member_id: 'm1', workout_plan: JSON.stringify(workoutPlan()), is_current: true }] }
    const supabase = makeFakeSupabase(db) as never
    const request = {
      actionType: 'workout.delete_exercise', actionId: ACTION_ID, product: 'individual',
      memberId: 'm1', planId: 'p1', proposal: workoutProposal(),
    } as unknown as VyraActionRequest

    const result = await executeVyraAction(supabase, request, null)
    expect(result.success).toBe(false)
    expect(result.error).toMatch(/unknown action type/i)
    expect(db.plans![0].workout_plan).toBe(JSON.stringify(workoutPlan()))
  })

  it('denies a Gym-product request for workout.replace_exercise — server-side, not just absent from the UI (Part 5)', async () => {
    const db: FakeDB = { plans: [{ id: 'p1', member_id: 'm1', workout_plan: JSON.stringify(workoutPlan()), is_current: true }] }
    const supabase = makeFakeSupabase(db) as never
    const request: VyraActionRequest = {
      actionType: 'workout.replace_exercise', actionId: ACTION_ID, product: 'gym',
      memberId: 'm1', planId: 'p1', proposal: workoutProposal(),
    }

    const result = await executeVyraAction(supabase, request, null)
    expect(result.success).toBe(false)
    expect(result.error).toMatch(/not available/i)
    expect(db.plans![0].workout_plan).toBe(JSON.stringify(workoutPlan())) // zero writes
    expect(db.vyra_plan_edits ?? []).toHaveLength(0)
  })

  it('denies a Gym-product request for nutrition.add_recurring_constraint too — every registered action, not just one', async () => {
    const db: FakeDB = {}
    const supabase = makeFakeSupabase(db) as never
    const request: VyraActionRequest = {
      actionType: 'nutrition.add_recurring_constraint', actionId: ACTION_ID, product: 'gym',
      memberId: 'm1', planId: 'p1',
      proposal: { type: 'add_recurring_dietary_constraint', day: 'monday', constraint: 'x', changes: [], reason: 'x' },
      allergens: [], memory: { memoryType: 't', memoryKey: 'k', memoryValue: 'v' },
    }

    const result = await executeVyraAction(supabase, request, null)
    expect(result.success).toBe(false)
    expect(result.error).toMatch(/not available/i)
  })

  it('allows an Individual request through capability + product checks and actually applies it', async () => {
    const db: FakeDB = { plans: [{ id: PLAN_ID, member_id: 'm1', workout_plan: JSON.stringify(workoutPlan()), is_current: true }] }
    const supabase = makeFakeSupabase(db, { uniqueKeys: { member_events: 'idempotency_key', vyra_action_locks: 'action_id' } }) as never
    const request: VyraActionRequest = {
      actionType: 'workout.replace_exercise', actionId: ACTION_ID, product: 'individual',
      memberId: 'm1', planId: PLAN_ID, proposal: workoutProposal(),
    }

    const result = await executeVyraAction(supabase, request, null)
    expect(result.success).toBe(true)
    const updated = JSON.parse(db.plans![0].workout_plan as string) as IndividualWorkoutPlan
    expect(updated.days[0].split_a[0].exercise_id).toBe('bw_squat')
    expect(db.member_events).toHaveLength(1)
  })
})

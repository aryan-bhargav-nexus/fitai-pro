import { describe, it, expect } from 'vitest'
import { makeFakeSupabase, type FakeDB } from './testUtils'
import { executeVyraAction } from '@/lib/vyra/actions/executor'
import type { VyraActionRequest } from '@/lib/vyra/actions/types'
import type { WorkoutMutationProposal } from '@/lib/individual/vyraMutations'
import type { IndividualWorkoutPlan } from '@/lib/individual/planSchema'

// Phase 3D.1 — atomic action-lock concurrency tests. Phase 3D's own
// idempotency tests (vyraActionIdempotency.test.ts) cover the SEQUENTIAL
// "confirm twice" case; these cover the race the check-then-act
// member_events lookup alone could not close (the Phase 3D final report's
// disclosed Part 33), now closed by vyra_action_locks
// (supabase/phase3d1-vyra-action-locks.sql, proposed but not applied).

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

const ACTION_ID = '00000000-0000-4000-8000-0000000000c1'
// Real plans.id is a Postgres uuid column; PlanEditedPayload validates
// plan_id as z.string().uuid() accordingly, so fixtures must match.
const PLAN_ID = '00000000-0000-4000-8000-0000000000c2'

function seedDb(overrides: Partial<FakeDB['plans'][number]> = {}): FakeDB {
  return {
    plans: [{ id: PLAN_ID, member_id: 'm1', workout_plan: JSON.stringify(workoutPlan()), is_current: true, ...overrides }],
  }
}

function fakeSupabase(db: FakeDB) {
  return makeFakeSupabase(db, {
    uniqueKeys: { member_events: 'idempotency_key', vyra_action_locks: 'action_id' },
  }) as never
}

function baseRequest(overrides: Partial<VyraActionRequest> = {}): VyraActionRequest {
  return {
    actionType: 'workout.replace_exercise', actionId: ACTION_ID, product: 'individual',
    memberId: 'm1', planId: PLAN_ID, proposal: workoutProposal(),
    ...overrides,
  } as VyraActionRequest
}

describe('vyra_action_locks — atomic idempotency (Phase 3D.1)', () => {
  it('first action claim succeeds', async () => {
    const db = seedDb()
    const supabase = fakeSupabase(db)

    const result = await executeVyraAction(supabase, baseRequest(), null)

    expect(result.success).toBe(true)
    expect(result.alreadyApplied).toBeFalsy()
    expect(db.vyra_action_locks).toHaveLength(1)
    expect(db.vyra_action_locks![0]).toMatchObject({ action_id: ACTION_ID, member_id: 'm1' })
    expect(db.plan_versions).toHaveLength(1)
    expect(db.member_events).toHaveLength(1)
  })

  it('same action_id second claim cannot execute mutation — sequential retry is a no-op', async () => {
    const db = seedDb()
    const supabase = fakeSupabase(db)

    const first = await executeVyraAction(supabase, baseRequest(), null)
    expect(first.success).toBe(true)
    const planAfterFirst = db.plans![0].workout_plan

    const second = await executeVyraAction(supabase, baseRequest(), null)
    expect(second.success).toBe(true)
    expect(second.alreadyApplied).toBe(true)

    // No second write, no second lock row, no second audit event.
    expect(db.plans![0].workout_plan).toBe(planAfterFirst)
    expect(db.vyra_action_locks).toHaveLength(1)
    expect(db.plan_versions).toHaveLength(1)
    expect(db.member_events).toHaveLength(1)
  })

  it('simultaneous-style duplicate confirm produces exactly one plan mutation, one current plan, one audit event', async () => {
    const db = seedDb()
    const supabase = fakeSupabase(db)

    const [a, b] = await Promise.all([
      executeVyraAction(supabase, baseRequest(), null),
      executeVyraAction(supabase, baseRequest(), null),
    ])

    // Exactly one of the two calls is the genuine, fresh application; the
    // other must be either a safe "already applied" or a safe "still in
    // progress" — never a second independent success.
    const freshSuccesses = [a, b].filter(r => r.success && !r.alreadyApplied)
    expect(freshSuccesses).toHaveLength(1)
    for (const r of [a, b]) {
      if (r === freshSuccesses[0]) continue
      expect(r.success && !r.alreadyApplied).toBe(false)
    }

    expect(db.plans).toHaveLength(1)
    expect(db.plans!.filter(p => p.is_current)).toHaveLength(1)
    expect(db.plan_versions).toHaveLength(1)
    expect(db.member_events).toHaveLength(1)
    expect(db.vyra_action_locks).toHaveLength(1)
  })

  it('completed duplicate (confirmed after the fact) returns a safe already-applied result', async () => {
    const db = seedDb()
    const supabase = fakeSupabase(db)

    const first = await executeVyraAction(supabase, baseRequest(), null)
    expect(first.success).toBe(true)

    const again = await executeVyraAction(supabase, baseRequest(), null)
    expect(again.success).toBe(true)
    expect(again.alreadyApplied).toBe(true)
    expect(again.inProgress).toBeFalsy()
  })

  it('in-progress duplicate does not falsely report success', async () => {
    const db = seedDb()
    // Simulate another request that has already claimed this actionId but
    // has not yet completed (no matching member_events row exists yet) —
    // exactly the state a genuinely concurrent request, or a process that
    // crashed after claiming the lock, would leave behind.
    db.vyra_action_locks = [{ action_id: ACTION_ID, member_id: 'm1', reserved_at: new Date().toISOString() }]
    const supabase = fakeSupabase(db)

    const result = await executeVyraAction(supabase, baseRequest(), null)

    expect(result.success).toBe(false)
    expect(result.alreadyApplied).toBeFalsy()
    expect(result.inProgress).toBe(true)
    // No mutation was executed on behalf of this duplicate request.
    expect(db.plans![0].workout_plan).toBe(JSON.stringify(workoutPlan()))
    expect(db.plan_versions ?? []).toHaveLength(0)
  })

  it('failed mutation releases the lock', async () => {
    const db = seedDb()
    const supabase = fakeSupabase(db)

    // A proposal that no longer matches the current plan (the exercise it
    // targets isn't there) — applyWorkoutMutation rejects this deterministically.
    const badProposal: WorkoutMutationProposal = { ...workoutProposal(), previous: exercise('nonexistent_id', 'Nonexistent') }
    const result = await executeVyraAction(supabase, baseRequest({ proposal: badProposal }), null)

    expect(result.success).toBe(false)
    expect(db.vyra_action_locks ?? []).toHaveLength(0)
    expect(db.plan_versions ?? []).toHaveLength(0)
    expect(db.member_events ?? []).toHaveLength(0)
  })

  it('retry after failure can claim the lock and succeed with the same actionId', async () => {
    const db = seedDb()
    const supabase = fakeSupabase(db)

    const badProposal: WorkoutMutationProposal = { ...workoutProposal(), previous: exercise('nonexistent_id', 'Nonexistent') }
    const failed = await executeVyraAction(supabase, baseRequest({ proposal: badProposal }), null)
    expect(failed.success).toBe(false)
    expect(db.vyra_action_locks ?? []).toHaveLength(0)

    // Same actionId, now with a proposal that actually matches the plan.
    const retried = await executeVyraAction(supabase, baseRequest(), null)
    expect(retried.success).toBe(true)
    expect(retried.alreadyApplied).toBeFalsy()
    expect(db.vyra_action_locks).toHaveLength(1)
    expect(db.member_events).toHaveLength(1)
  })

  it('an action_id already claimed by another member can never resolve as success for this member', async () => {
    const db = seedDb()
    // Someone else's in-flight (or completed) claim on this exact actionId.
    db.vyra_action_locks = [{ action_id: ACTION_ID, member_id: 'someone-else', reserved_at: new Date().toISOString() }]
    const supabase = fakeSupabase(db)

    const result = await executeVyraAction(supabase, baseRequest({ memberId: 'm1' }), null)

    expect(result.success).toBe(false)
    expect(result.alreadyApplied).toBeFalsy()
    expect(result.inProgress).toBeFalsy()
    // No mutation happened on m1's plan, and the other member's lock row is untouched.
    expect(db.plans![0].workout_plan).toBe(JSON.stringify(workoutPlan()))
    expect(db.vyra_action_locks).toHaveLength(1)
    expect(db.vyra_action_locks![0].member_id).toBe('someone-else')
  })

  it('a stale proposal (plan no longer current) performs zero writes', async () => {
    const db = seedDb({ is_current: false })
    const supabase = fakeSupabase(db)

    const result = await executeVyraAction(supabase, baseRequest(), null)

    expect(result.success).toBe(false)
    expect(db.plans![0].workout_plan).toBe(JSON.stringify(workoutPlan()))
    expect(db.plan_versions ?? []).toHaveLength(0)
    expect(db.member_events ?? []).toHaveLength(0)
    expect(db.vyra_action_locks ?? []).toHaveLength(0)
  })

  it('a capability failure never claims a lock', async () => {
    const db = seedDb()
    const supabase = fakeSupabase(db)

    const result = await executeVyraAction(supabase, baseRequest({ product: 'gym' }), null)

    expect(result.success).toBe(false)
    expect(db.vyra_action_locks ?? []).toHaveLength(0)
  })

  it('an unknown/invalid action type never claims a lock', async () => {
    const db = seedDb()
    const supabase = fakeSupabase(db)

    const result = await executeVyraAction(supabase, { ...baseRequest(), actionType: 'workout.delete_exercise' } as never, null)

    expect(result.success).toBe(false)
    expect(db.vyra_action_locks ?? []).toHaveLength(0)
  })
})

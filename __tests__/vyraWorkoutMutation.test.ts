import { describe, it, expect } from 'vitest'
import { makeFakeSupabase, type FakeDB } from './testUtils'
import { buildWorkoutReplacementProposal, applyWorkoutMutation } from '@/lib/individual/vyraMutations'
import type { VyraContext } from '@/lib/individual/vyraContext'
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

function context(overrides: Partial<VyraContext> = {}): VyraContext {
  return {
    memberId: 'm1', name: 'Test',
    profile: {
      primary_goal: 'fat_loss', target_goal: null, height_cm: null, weight_kg: null, body_type: null,
      training_experience: 'beginner', days_available: 1, session_duration_minutes: 45,
      available_equipment: ['Full commercial gym'], dietary_preference: 'vegetarian', allergens: [], injury_history: null,
    },
    bca: { hasReading: false, latestDate: null, metrics: null },
    plan: { planId: 'p1', hasIndividualPlan: true, activeBlock: 'A', weekNumber: 1, workout: workoutPlan(), nutrition: null },
    recentCheckins: [], durableMemory: [], temporaryContext: [],
    training: {
      recentWorkouts: [], exerciseHistory: {},
      adherence: { completedWorkouts: 0, abandonedWorkouts: 0, completionRate: 0, workoutsThisWeek: 0, lastWorkoutAt: null },
      currentWorkout: null,
    },
    ...overrides,
  }
}

describe('buildWorkoutReplacementProposal — Phase 3 Rule 4, Phase 4 Part 8', () => {
  it('finds a same-family substitute for an unavailable exercise', () => {
    const proposal = buildWorkoutReplacementProposal(context(), { day: 'Day 1', split: 'split_a', exercise_id: 'hack_squat' })
    expect(proposal).not.toBeNull()
    expect(proposal!.replacement.exercise_id).not.toBe('hack_squat')
    expect(proposal!.previous.exercise_id).toBe('hack_squat')
  })

  it('returns null when the target exercise is not actually in the plan', () => {
    const proposal = buildWorkoutReplacementProposal(context(), { day: 'Day 1', split: 'split_a', exercise_id: 'not_in_plan' })
    expect(proposal).toBeNull()
  })

  it('returns null when the target day does not exist', () => {
    const proposal = buildWorkoutReplacementProposal(context(), { day: 'Day 9', split: 'split_a', exercise_id: 'hack_squat' })
    expect(proposal).toBeNull()
  })

  it('never proposes a replacement the user\'s equipment cannot support', () => {
    const ctx = context({ profile: { ...context().profile, available_equipment: ['Bodyweight only'] } })
    const proposal = buildWorkoutReplacementProposal(ctx, { day: 'Day 1', split: 'split_a', exercise_id: 'hack_squat' })
    expect(proposal).not.toBeNull()
    expect(proposal!.replacement.exercise_id).toBe('bw_squat') // bodyweight squat, same family
  })
})

describe('applyWorkoutMutation — Phase 4 Part 7/24/25, controlled write path', () => {
  it('applies a valid, confirmed proposal and records an audit row', async () => {
    const db: FakeDB = { plans: [{ id: 'p1', member_id: 'm1', workout_plan: JSON.stringify(workoutPlan()), is_current: true }] }
    const supabase = makeFakeSupabase(db) as never
    const proposal = buildWorkoutReplacementProposal(context(), { day: 'Day 1', split: 'split_a', exercise_id: 'hack_squat' })!

    const result = await applyWorkoutMutation(supabase, 'm1', 'p1', proposal)
    expect(result.ok).toBe(true)

    const updatedPlan = JSON.parse(db.plans![0].workout_plan as string) as IndividualWorkoutPlan
    expect(updatedPlan.days[0].split_a[0].exercise_id).toBe(proposal.replacement.exercise_id)
    // Split B is untouched by an edit targeted at split_a.
    expect(updatedPlan.days[0].split_b[0].exercise_id).toBe('hack_squat')

    expect(db.vyra_plan_edits).toHaveLength(1)
    expect(db.vyra_plan_edits![0]).toMatchObject({ member_id: 'm1', plan_id: 'p1', change_type: 'replace_exercise', source: 'vyra', user_confirmed: true })
    expect(db.plan_versions).toHaveLength(1)
  })

  it('rejects a mutation targeting a plan owned by a different member (cross-user protection, Phase 4 Part 24)', async () => {
    const db: FakeDB = { plans: [{ id: 'p1', member_id: 'victim', workout_plan: JSON.stringify(workoutPlan()), is_current: true }] }
    const supabase = makeFakeSupabase(db) as never
    const proposal = buildWorkoutReplacementProposal(context(), { day: 'Day 1', split: 'split_a', exercise_id: 'hack_squat' })!

    const result = await applyWorkoutMutation(supabase, 'attacker', 'p1', proposal)
    expect(result.ok).toBe(false)
    expect(db.plans![0].workout_plan).toBe(JSON.stringify(workoutPlan())) // unchanged
    expect(db.vyra_plan_edits ?? []).toHaveLength(0)
  })

  it('rejects a mutation whose target exercise is no longer present (plan changed since proposal was shown)', async () => {
    const currentPlan = workoutPlan()
    currentPlan.days[0].split_a[0].exercise_id = 'already_changed'
    const db: FakeDB = { plans: [{ id: 'p1', member_id: 'm1', workout_plan: JSON.stringify(currentPlan), is_current: true }] }
    const supabase = makeFakeSupabase(db) as never
    const proposal = buildWorkoutReplacementProposal(context(), { day: 'Day 1', split: 'split_a', exercise_id: 'hack_squat' })!

    const result = await applyWorkoutMutation(supabase, 'm1', 'p1', proposal)
    expect(result.ok).toBe(false)
    expect(result.error).toMatch(/no longer part of your plan/i)
  })

  it('rejects when no current plan exists for that plan id at all', async () => {
    const db: FakeDB = {}
    const supabase = makeFakeSupabase(db) as never
    const proposal = buildWorkoutReplacementProposal(context(), { day: 'Day 1', split: 'split_a', exercise_id: 'hack_squat' })!
    const result = await applyWorkoutMutation(supabase, 'm1', 'does-not-exist', proposal)
    expect(result.ok).toBe(false)
  })

  // Phase 2 Part 14 — the plan was current when applyWorkoutMutation's own
  // read ran (so it passes that check), but a regeneration flips is_current
  // off before this mutation's write reaches the database — the exact race
  // the audit flagged. The final UPDATE must re-assert is_current=true and
  // treat a zero-row result as a conflict, never a silent success.
  it('does not silently write to a plan that stopped being current between read and write', async () => {
    const db: FakeDB = { plans: [{ id: 'p1', member_id: 'm1', workout_plan: JSON.stringify(workoutPlan()), is_current: true }] }
    let plansFromCalls = 0
    const racySupabase = {
      from(table: string) {
        if (table === 'plans') {
          plansFromCalls++
          // First call is applyWorkoutMutation's own read; flip is_current
          // off before its second call (the write) reaches the database —
          // simulating a regeneration that completed in that exact gap.
          if (plansFromCalls === 2) db.plans![0].is_current = false
        }
        return makeFakeSupabase(db).from(table)
      },
    }
    const proposal = buildWorkoutReplacementProposal(context(), { day: 'Day 1', split: 'split_a', exercise_id: 'hack_squat' })!

    const result = await applyWorkoutMutation(racySupabase as never, 'm1', 'p1', proposal)
    expect(result.ok).toBe(false)
    expect(result.error).toMatch(/updated elsewhere/i)
    // The historical row itself must be untouched by the rejected write.
    expect(db.plans![0].workout_plan).toBe(JSON.stringify(workoutPlan()))
    expect(db.plan_versions ?? []).toHaveLength(0)
  })
})

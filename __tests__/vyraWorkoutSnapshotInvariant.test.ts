import { describe, it, expect } from 'vitest'
import { makeFakeSupabase, type FakeDB } from './testUtils'
import { startWorkout, getActiveWorkout } from '@/lib/services/workout'
import { applyWorkoutMutation, type WorkoutMutationProposal } from '@/lib/individual/vyraMutations'
import type { IndividualWorkoutPlan } from '@/lib/individual/planSchema'

// Phase 3D Part 17 — an already-started workout session's snapshot must
// never be affected by a VYRA-confirmed plan mutation that runs later. This
// exercises the REAL controlled-action mutation path (applyWorkoutMutation),
// not a hand-edited plan row, closing the gap the Phase 2 regression test
// (workoutService.test.ts, "plan regeneration during an active workout")
// leaves open — that test simulates a plan change by overwriting the row
// directly; this one proves the actual VYRA write path has the same
// guarantee, which is enforced independently by a DB trigger in production
// (guard_workout_session_exercise_snapshot, supabase/workout-logging.sql).

function rx(exerciseId: string, name: string, overrides: Record<string, unknown> = {}) {
  return {
    exercise_id: exerciseId, name, sets: 3, reps: '8-10', rest_seconds: 90, effort: 'RPE 8',
    progression: 'Add load when all sets hit the top of the rep range.', intent: 'Primary movement for this session.',
    equipment: ['barbell'], movement_pattern: 'horizontal_push',
    ...overrides,
  }
}

const NOW = new Date().toISOString()

function workoutPlan(): IndividualWorkoutPlan {
  return {
    format: 'individual_v1', plan_name: 'Test Plan', goal: 'strength', duration_weeks: 4,
    training_days_per_week: 3, session_duration_minutes: 60,
    days: [{
      day: 'Monday', focus: 'Full Body',
      split_a: [rx('barbell_bench_press', 'Barbell Bench Press')],
      split_b: [rx('barbell_bench_press', 'Barbell Bench Press')],
    }],
    block_summary: { split_a_focus: 'Strength', split_b_focus: 'Hypertrophy', progression_note: 'Progress weekly.' },
  }
}

function seedDb(): FakeDB {
  return {
    profiles: [{ id: 'profile-1', user_id: 'user-1', gym_id: null, audience: 'individual' }],
    plans: [{ id: 'plan-1', member_id: 'profile-1', workout_plan: JSON.stringify(workoutPlan()), generated_at: NOW, is_current: true }],
    workout_sessions: [], workout_session_exercises: [], workout_sets: [],
  }
}

function fakeOpts() {
  return {
    uniqueKeys: {
      workout_sessions: { columns: 'member_id', where: { status: 'in_progress' } },
      workout_session_exercises: ['session_id', 'position'],
      workout_sets: ['session_exercise_id', 'set_number'],
    },
  }
}

describe('applyWorkoutMutation vs. an already-active workout session — Phase 3D Part 17', () => {
  it('a VYRA-confirmed exercise replacement never changes an already-started session\'s frozen prescription', async () => {
    const db = seedDb()
    const supabase = makeFakeSupabase(db, fakeOpts())

    const started = await startWorkout(supabase as any, 'user-1', 'individual', 'Monday')
    expect(started.ok).toBe(true)
    if (!started.ok) return
    const originalBench = started.data.bundle.exercises.find(e => e.exercise_id === 'barbell_bench_press')!
    expect(originalBench.prescription.reps).toBe('8-10')

    const proposal: WorkoutMutationProposal = {
      type: 'replace_exercise', day: 'Monday', split: 'split_a',
      previous: rx('barbell_bench_press', 'Barbell Bench Press'),
      replacement: rx('db_bench_press', 'Dumbbell Bench Press', { reps: '10-12', sets: 4 }),
      reason: 'test reason',
    }
    const applyResult = await applyWorkoutMutation(supabase as any, 'profile-1', 'plan-1', proposal)
    expect(applyResult.ok).toBe(true)

    // The current plan really did change...
    const updatedPlan = JSON.parse(db.plans![0].workout_plan as string) as IndividualWorkoutPlan
    expect(updatedPlan.days[0].split_a[0].exercise_id).toBe('db_bench_press')

    // ...but the already-active session's snapshot did not.
    const active = await getActiveWorkout(supabase as any, 'user-1', 'individual')
    expect(active.ok).toBe(true)
    if (!active.ok || !active.data) return
    const stillOriginal = active.data.exercises.find(e => e.exercise_id === 'barbell_bench_press')
    expect(stillOriginal).toBeDefined()
    expect(stillOriginal!.prescription.reps).toBe('8-10')
    expect(active.data.exercises.some(e => e.exercise_id === 'db_bench_press')).toBe(false)
  })

  it('a fresh session started after the mutation uses the new plan', async () => {
    const db = seedDb()
    const supabase = makeFakeSupabase(db, fakeOpts())

    const first = await startWorkout(supabase as any, 'user-1', 'individual', 'Monday')
    expect(first.ok).toBe(true)
    if (!first.ok) return
    await supabase.from('workout_sessions').update({ status: 'completed' }).eq('id', first.data.bundle.session.id)

    const proposal: WorkoutMutationProposal = {
      type: 'replace_exercise', day: 'Monday', split: 'split_a',
      previous: rx('barbell_bench_press', 'Barbell Bench Press'),
      replacement: rx('db_bench_press', 'Dumbbell Bench Press', { reps: '10-12', sets: 4 }),
      reason: 'test reason',
    }
    await applyWorkoutMutation(supabase as any, 'profile-1', 'plan-1', proposal)

    const second = await startWorkout(supabase as any, 'user-1', 'individual', 'Monday')
    expect(second.ok).toBe(true)
    if (!second.ok) return
    expect(second.data.bundle.exercises.some(e => e.exercise_id === 'db_bench_press')).toBe(true)
    expect(second.data.bundle.exercises.some(e => e.exercise_id === 'barbell_bench_press')).toBe(false)
  })
})

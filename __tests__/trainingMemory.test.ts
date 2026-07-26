import { describe, it, expect } from 'vitest'
import { makeFakeSupabase, type FakeDB } from './testUtils'
import { startWorkout, logSet, completeWorkout } from '@/lib/services/workout'
import { assembleTrainingMemory } from '@/lib/services/trainingMemory'

// Phase 2F Part 11/12/13 — assembleTrainingMemory's bounds and its
// server-side ownership verification of a client-supplied activeContext.
// Reuses the real exerciseLibrary catalog ids (same convention as
// workoutService.test.ts) so tracking_modality resolution is exercised
// end-to-end, not stubbed.

function rx(exerciseId: string, name: string, overrides: Record<string, unknown> = {}) {
  return {
    exercise_id: exerciseId, name, sets: 3, reps: '8-10', rest_seconds: 90,
    effort: 'RPE 8', progression: 'Add load when all sets hit the top of the rep range.',
    intent: 'Primary movement for this session.', equipment: ['barbell'], movement_pattern: 'horizontal_push',
    ...overrides,
  }
}

const NOW = new Date().toISOString()

function buildPlanJson() {
  const splitA = [
    rx('barbell_bench_press', 'Barbell Bench Press'),
    rx('pushup', 'Push-Up', { equipment: ['bodyweight'], movement_pattern: 'horizontal_push' }),
  ]
  return JSON.stringify({
    format: 'individual_v1', plan_name: 'Test Plan', goal: 'strength', duration_weeks: 4,
    training_days_per_week: 3, session_duration_minutes: 60,
    days: [{ day: 'Monday', focus: 'Full Body', split_a: splitA, split_b: [rx('barbell_bench_press', 'Barbell Bench Press')] }],
    block_summary: { split_a_focus: 'Strength', split_b_focus: 'Hypertrophy', progression_note: 'Progress weekly.' },
  })
}

function seedDb(): FakeDB {
  return {
    profiles: [
      { id: 'profile-1', user_id: 'user-1', gym_id: null, audience: 'individual' },
      { id: 'profile-2', user_id: 'user-2', gym_id: null, audience: 'individual' },
    ],
    plans: [{ id: 'plan-1', member_id: 'profile-1', workout_plan: buildPlanJson(), generated_at: NOW, is_current: true }],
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

describe('assembleTrainingMemory — Phase 2F Part 11/12', () => {
  it('returns a safe empty shape for a member with no history', async () => {
    const db = seedDb()
    const supabase = makeFakeSupabase(db, fakeOpts())
    const memory = await assembleTrainingMemory(supabase as any, 'user-1', 'individual')
    expect(memory.recentWorkouts).toEqual([])
    expect(memory.exerciseHistory).toEqual({})
    expect(memory.adherence.completedWorkouts).toBe(0)
    expect(memory.currentWorkout).toBeNull()
  })

  it('bounds recentWorkouts to the last 5, even with more history', async () => {
    const db = seedDb()
    const supabase = makeFakeSupabase(db, fakeOpts())
    // Recent relative dates (within the 30-day adherence window) — a fixed
    // past date would age out of that window as real time passes.
    for (let i = 0; i < 7; i++) {
      const started = await startWorkout(supabase as any, 'user-1', 'individual', 'Monday')
      if (!started.ok) throw new Error('setup failed')
      const daysAgo = 6 - i
      db.workout_sessions.find((s: any) => s.id === started.data.bundle.session.id)!.started_at = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString()
      await completeWorkout(supabase as any, 'user-1', 'individual', started.data.bundle.session.id)
    }
    const memory = await assembleTrainingMemory(supabase as any, 'user-1', 'individual')
    expect(memory.recentWorkouts).toHaveLength(5)
    expect(memory.adherence.completedWorkouts).toBe(7) // adherence counts the full 30-day window, not just the 5 shown
  })

  it('includes an active workout with the canonical exercise name when activeContext is owned by the caller', async () => {
    const db = seedDb()
    const supabase = makeFakeSupabase(db, fakeOpts())
    const started = await startWorkout(supabase as any, 'user-1', 'individual', 'Monday')
    if (!started.ok) throw new Error('setup failed')
    const bench = started.data.bundle.exercises.find(e => e.exercise_id === 'barbell_bench_press')!
    await logSet(supabase as any, 'user-1', 'individual', { sessionExerciseId: bench.id, setNumber: 1, actualLoad: 60, actualReps: 8 })

    const memory = await assembleTrainingMemory(supabase as any, 'user-1', 'individual', {
      activeContext: { surface: 'workout', sessionId: started.data.bundle.session.id, exerciseId: 'barbell_bench_press' },
    })
    expect(memory.currentWorkout).not.toBeNull()
    expect(memory.currentWorkout!.exerciseName).toBe('Barbell Bench Press')
    expect(memory.currentWorkout!.exerciseId).toBe('barbell_bench_press')
    expect(memory.currentWorkout!.setsLoggedSoFar).toBe(1)
  })

  it('silently ignores a sessionId that does not belong to the caller instead of erroring', async () => {
    const db = seedDb()
    const supabase = makeFakeSupabase(db, fakeOpts())
    const started = await startWorkout(supabase as any, 'user-1', 'individual', 'Monday')
    if (!started.ok) throw new Error('setup failed')

    // user-2 supplies user-1's real, active session id — never trusted
    // purely because the client sent it (Part 3).
    const memory = await assembleTrainingMemory(supabase as any, 'user-2', 'individual', {
      activeContext: { surface: 'workout', sessionId: started.data.bundle.session.id, exerciseId: 'barbell_bench_press' },
    })
    expect(memory.currentWorkout).toBeNull()
  })

  it('silently ignores a forged/nonexistent sessionId', async () => {
    const db = seedDb()
    const supabase = makeFakeSupabase(db, fakeOpts())
    const memory = await assembleTrainingMemory(supabase as any, 'user-1', 'individual', {
      activeContext: { surface: 'workout', sessionId: 'nonexistent-session-id', exerciseId: 'barbell_bench_press' },
    })
    expect(memory.currentWorkout).toBeNull()
  })

  it('never mixes another member\'s recent workouts into the caller\'s memory', async () => {
    const db = seedDb()
    const supabase = makeFakeSupabase(db, fakeOpts())
    // Only user-1 has a plan/history in this fixture; user-2's memory must
    // stay empty rather than accidentally reading user-1's rows.
    const memory = await assembleTrainingMemory(supabase as any, 'user-2', 'individual')
    expect(memory.recentWorkouts).toEqual([])
  })
})

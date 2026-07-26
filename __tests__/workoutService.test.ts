import { describe, it, expect, beforeEach } from 'vitest'
import { makeFakeSupabase, type FakeDB } from './testUtils'
import {
  startWorkout, getActiveWorkout, logSet, editSet, deleteSet,
  skipExercise, completeExercise, completeWorkout, abandonWorkout,
  getWorkoutHistory, getWorkoutSession, validateSetDataForModality, getPreviousPerformance,
} from '@/lib/services/workout'

// Individual plan fixtures use REAL exerciseLibrary catalog ids so
// tracking_modality resolution is exercised end-to-end, exactly like
// production: barbell_bench_press=load_reps, pushup=reps_only, plank=duration,
// farmer_carry=load_duration (see lib/individual/exerciseLibrary.ts).
function rx(exerciseId: string, name: string, overrides: Record<string, unknown> = {}) {
  return {
    exercise_id: exerciseId,
    name,
    sets: 3,
    reps: '8-10',
    rest_seconds: 90,
    effort: 'RPE 8',
    progression: 'Add load when all sets hit the top of the rep range.',
    intent: 'Primary movement for this session.',
    equipment: ['barbell'],
    movement_pattern: 'horizontal_push',
    ...overrides,
  }
}

function buildPlanJson(opts: { generatedAt: string; splitA?: ReturnType<typeof rx>[] }) {
  const splitA = opts.splitA ?? [
    rx('barbell_bench_press', 'Barbell Bench Press'),
    rx('pushup', 'Push-Up', { equipment: ['bodyweight'], movement_pattern: 'horizontal_push' }),
    rx('plank', 'Plank', { equipment: ['bodyweight'], movement_pattern: 'core', reps: '45s' }),
    rx('farmer_carry', "Farmer's Carry", { equipment: ['dumbbells'], movement_pattern: 'carry', reps: '40m' }),
  ]
  return JSON.stringify({
    format: 'individual_v1',
    plan_name: 'Test Plan',
    goal: 'strength',
    duration_weeks: 4,
    training_days_per_week: 3,
    session_duration_minutes: 60,
    days: [
      { day: 'Monday', focus: 'Full Body', split_a: splitA, split_b: [rx('barbell_bench_press', 'Barbell Bench Press')] },
    ],
    block_summary: { split_a_focus: 'Strength', split_b_focus: 'Hypertrophy', progression_note: 'Progress weekly.' },
  })
}

const NOW = new Date().toISOString() // week 1 -> always resolves to Split A

function seedDb(planOverrides?: { splitA?: ReturnType<typeof rx>[] }): FakeDB {
  return {
    profiles: [
      { id: 'profile-1', user_id: 'user-1', gym_id: null, audience: 'individual' },
      { id: 'profile-2', user_id: 'user-2', gym_id: null, audience: 'individual' },
    ],
    plans: [
      { id: 'plan-1', member_id: 'profile-1', workout_plan: buildPlanJson({ generatedAt: NOW, ...planOverrides }), generated_at: NOW, is_current: true },
    ],
    workout_sessions: [],
    workout_session_exercises: [],
    workout_sets: [],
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

describe('startWorkout', () => {
  let db: FakeDB
  beforeEach(() => { db = seedDb() })

  it('starts a weighted (load_reps) workout and snapshots position/modality/prescription from the catalog', async () => {
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await startWorkout(supabase as any, 'user-1', 'Monday')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.resumed).toBe(false)
    expect(result.data.bundle.session.audience).toBe('individual')
    expect(result.data.bundle.session.source_day_label).toBe('Monday')
    expect(result.data.bundle.session.source_split).toBe('split_a')
    expect(result.data.bundle.session.status).toBe('in_progress')

    const bench = result.data.bundle.exercises.find(e => e.exercise_id === 'barbell_bench_press')!
    expect(bench.position).toBe(1)
    expect(bench.tracking_modality).toBe('load_reps')
    expect(bench.prescription).toEqual({
      sets: 3, reps: '8-10', rest_seconds: 90, effort: 'RPE 8',
      progression: 'Add load when all sets hit the top of the rep range.',
      intent: 'Primary movement for this session.',
    })
  })

  it('snapshots a reps_only exercise without a load field', async () => {
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await startWorkout(supabase as any, 'user-1', 'Monday')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const pushup = result.data.bundle.exercises.find(e => e.exercise_id === 'pushup')!
    expect(pushup.tracking_modality).toBe('reps_only')
  })

  it('snapshots a duration exercise', async () => {
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await startWorkout(supabase as any, 'user-1', 'Monday')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const plank = result.data.bundle.exercises.find(e => e.exercise_id === 'plank')!
    expect(plank.tracking_modality).toBe('duration')
  })

  it('snapshots a load_duration exercise (Farmer Carry)', async () => {
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await startWorkout(supabase as any, 'user-1', 'Monday')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const carry = result.data.bundle.exercises.find(e => e.exercise_id === 'farmer_carry')!
    expect(carry.tracking_modality).toBe('load_duration')
  })

  it('a second Start Workout call resumes the same session instead of creating a duplicate', async () => {
    const supabase = makeFakeSupabase(db, fakeOpts())
    const first = await startWorkout(supabase as any, 'user-1', 'Monday')
    expect(first.ok).toBe(true)
    if (!first.ok) return

    const second = await startWorkout(supabase as any, 'user-1', 'Monday')
    expect(second.ok).toBe(true)
    if (!second.ok) return
    expect(second.data.resumed).toBe(true)
    expect(second.data.bundle.session.id).toBe(first.data.bundle.session.id)
    expect(db.workout_sessions).toHaveLength(1)
  })

  it('rejects a day that is not in the current plan', async () => {
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await startWorkout(supabase as any, 'user-1', 'Friday')
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.code).toBe('INVALID_DAY')
  })

  it('rejects starting when there is no current plan', async () => {
    db.plans = []
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await startWorkout(supabase as any, 'user-1', 'Monday')
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.code).toBe('NO_WORKOUT_PLAN')
  })

  it('rejects an exercise_id that has fallen out of the catalog, without creating an orphan session', async () => {
    db = seedDb({ splitA: [rx('not_a_real_exercise', 'Mystery Move')] })
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await startWorkout(supabase as any, 'user-1', 'Monday')
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.code).toBe('INVALID_EXERCISE')
    expect(db.workout_sessions).toHaveLength(0)
  })

  it('rejects an unauthenticated / non-Individual identity', async () => {
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await startWorkout(supabase as any, 'no-such-user', 'Monday')
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.code).toBe('UNAUTHORIZED')
  })
})

describe('getActiveWorkout', () => {
  let db: FakeDB
  beforeEach(() => { db = seedDb() })

  it('returns null when there is no active workout', async () => {
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await getActiveWorkout(supabase as any, 'user-1')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data).toBeNull()
  })

  it('resumes an active workout with exercises and sets in order', async () => {
    const supabase = makeFakeSupabase(db, fakeOpts())
    const started = await startWorkout(supabase as any, 'user-1', 'Monday')
    expect(started.ok).toBe(true)
    if (!started.ok) return
    const bench = started.data.bundle.exercises.find(e => e.exercise_id === 'barbell_bench_press')!

    await logSet(supabase as any, 'user-1', { sessionExerciseId: bench.id, setNumber: 2, actualLoad: 60, actualReps: 8 })
    await logSet(supabase as any, 'user-1', { sessionExerciseId: bench.id, setNumber: 1, actualLoad: 55, actualReps: 8 })

    const result = await getActiveWorkout(supabase as any, 'user-1')
    expect(result.ok).toBe(true)
    if (!result.ok || !result.data) return
    expect(result.data.exercises.map(e => e.exercise_id)).toEqual(['barbell_bench_press', 'pushup', 'plank', 'farmer_carry'])
    const benchResult = result.data.exercises.find(e => e.exercise_id === 'barbell_bench_press')!
    expect(benchResult.sets.map(s => s.set_number)).toEqual([1, 2])
  })
})

describe('logSet', () => {
  let db: FakeDB
  let supabase: ReturnType<typeof makeFakeSupabase>
  let exerciseIds: Record<string, string>

  beforeEach(async () => {
    db = seedDb()
    supabase = makeFakeSupabase(db, fakeOpts())
    const started = await startWorkout(supabase as any, 'user-1', 'Monday')
    if (!started.ok) throw new Error('setup failed')
    exerciseIds = Object.fromEntries(started.data.bundle.exercises.map(e => [e.exercise_id!, e.id]))
  })

  it('logs a load_reps set', async () => {
    const result = await logSet(supabase as any, 'user-1', { sessionExerciseId: exerciseIds.barbell_bench_press, setNumber: 1, actualLoad: 60, actualReps: 8 })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.actual_load).toBe(60)
    expect(result.data.actual_reps).toBe(8)
    expect(result.data.actual_duration_seconds).toBeNull()
  })

  it('logs a reps_only set with no load field', async () => {
    const result = await logSet(supabase as any, 'user-1', { sessionExerciseId: exerciseIds.pushup, setNumber: 1, actualReps: 20 })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.actual_reps).toBe(20)
    expect(result.data.actual_load).toBeNull()
  })

  it('logs a duration set', async () => {
    const result = await logSet(supabase as any, 'user-1', { sessionExerciseId: exerciseIds.plank, setNumber: 1, actualDurationSeconds: 45 })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.actual_duration_seconds).toBe(45)
    expect(result.data.actual_load).toBeNull()
    expect(result.data.actual_reps).toBeNull()
  })

  it('logs a load_duration set (Farmer Carry) with reps left null', async () => {
    const result = await logSet(supabase as any, 'user-1', { sessionExerciseId: exerciseIds.farmer_carry, setNumber: 1, actualLoad: 24, actualDurationSeconds: 40 })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.actual_load).toBe(24)
    expect(result.data.actual_duration_seconds).toBe(40)
    expect(result.data.actual_reps).toBeNull()
  })

  it('rejects load_reps data missing reps', async () => {
    const result = await logSet(supabase as any, 'user-1', { sessionExerciseId: exerciseIds.barbell_bench_press, setNumber: 1, actualLoad: 60 })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.code).toBe('INVALID_MODALITY_DATA')
  })

  it('rejects a fake 0kg load on a reps_only exercise', async () => {
    const result = await logSet(supabase as any, 'user-1', { sessionExerciseId: exerciseIds.pushup, setNumber: 1, actualReps: 20, actualLoad: 0 })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.code).toBe('INVALID_MODALITY_DATA')
  })

  it('rejects a negative value', async () => {
    const result = await logSet(supabase as any, 'user-1', { sessionExerciseId: exerciseIds.plank, setNumber: 1, actualDurationSeconds: -5 })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.code).toBe('INVALID_MODALITY_DATA')
  })

  it('a duplicate set submission converges on one row (retry-safe), reflecting the latest values', async () => {
    await logSet(supabase as any, 'user-1', { sessionExerciseId: exerciseIds.barbell_bench_press, setNumber: 1, actualLoad: 60, actualReps: 8 })
    const retry = await logSet(supabase as any, 'user-1', { sessionExerciseId: exerciseIds.barbell_bench_press, setNumber: 1, actualLoad: 62.5, actualReps: 7 })
    expect(retry.ok).toBe(true)
    if (!retry.ok) return
    expect(retry.data.actual_load).toBe(62.5)
    expect(retry.data.actual_reps).toBe(7)
    expect(db.workout_sets.filter(s => s.session_exercise_id === exerciseIds.barbell_bench_press)).toHaveLength(1)
  })

  it('allows extra sets beyond the prescribed count of 3', async () => {
    for (let n = 1; n <= 4; n++) {
      const r = await logSet(supabase as any, 'user-1', { sessionExerciseId: exerciseIds.barbell_bench_press, setNumber: n, actualLoad: 60, actualReps: 8 })
      expect(r.ok).toBe(true)
    }
    expect(db.workout_sets.filter(s => s.session_exercise_id === exerciseIds.barbell_bench_press)).toHaveLength(4)
  })

  it('allows fewer sets than prescribed (only 2 of 3 logged)', async () => {
    await logSet(supabase as any, 'user-1', { sessionExerciseId: exerciseIds.barbell_bench_press, setNumber: 1, actualLoad: 60, actualReps: 8 })
    await logSet(supabase as any, 'user-1', { sessionExerciseId: exerciseIds.barbell_bench_press, setNumber: 2, actualLoad: 60, actualReps: 8 })
    expect(db.workout_sets.filter(s => s.session_exercise_id === exerciseIds.barbell_bench_press)).toHaveLength(2)
    const complete = await completeExercise(supabase as any, 'user-1', exerciseIds.barbell_bench_press)
    expect(complete.ok).toBe(true) // performance records reality, not the prescription
  })

  it('rejects logging a set once the workout is no longer active', async () => {
    const { data: session } = await (supabase as any).from('workout_sessions').select('*').eq('member_id', 'profile-1').eq('status', 'in_progress').maybeSingle()
    await abandonWorkout(supabase as any, 'user-1', session.id)
    const result = await logSet(supabase as any, 'user-1', { sessionExerciseId: exerciseIds.barbell_bench_press, setNumber: 1, actualLoad: 60, actualReps: 8 })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.code).toBe('SESSION_NOT_ACTIVE')
  })
})

describe('editSet / deleteSet', () => {
  let db: FakeDB
  let supabase: ReturnType<typeof makeFakeSupabase>
  let benchExerciseId: string
  let setId: string

  beforeEach(async () => {
    db = seedDb()
    supabase = makeFakeSupabase(db, fakeOpts())
    const started = await startWorkout(supabase as any, 'user-1', 'Monday')
    if (!started.ok) throw new Error('setup failed')
    benchExerciseId = started.data.bundle.exercises.find(e => e.exercise_id === 'barbell_bench_press')!.id
    const logged = await logSet(supabase as any, 'user-1', { sessionExerciseId: benchExerciseId, setNumber: 1, actualLoad: 60, actualReps: 8 })
    if (!logged.ok) throw new Error('setup failed')
    setId = logged.data.id
  })

  it('edits a set, preserving fields not included in the patch', async () => {
    const result = await editSet(supabase as any, 'user-1', setId, { actualLoad: 65 })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.actual_load).toBe(65)
    expect(result.data.actual_reps).toBe(8) // untouched
  })

  it('rejects an edit that would produce invalid modality data', async () => {
    const result = await editSet(supabase as any, 'user-1', setId, { actualReps: null })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.code).toBe('INVALID_MODALITY_DATA')
  })

  it('deletes a set', async () => {
    const result = await deleteSet(supabase as any, 'user-1', setId)
    expect(result.ok).toBe(true)
    expect(db.workout_sets.find(s => s.id === setId)).toBeUndefined()
  })

  it('a wrong user cannot edit or delete another member\'s set', async () => {
    const editResult = await editSet(supabase as any, 'user-2', setId, { actualLoad: 999 })
    expect(editResult.ok).toBe(false)
    if (!editResult.ok) expect(editResult.code).toBe('SET_NOT_FOUND')

    const deleteResult = await deleteSet(supabase as any, 'user-2', setId)
    expect(deleteResult.ok).toBe(false)
    if (!deleteResult.ok) expect(deleteResult.code).toBe('SET_NOT_FOUND')

    // Nothing actually changed.
    expect(db.workout_sets.find(s => s.id === setId)?.actual_load).toBe(60)
  })
})

describe('skipExercise / completeExercise', () => {
  let db: FakeDB
  let supabase: ReturnType<typeof makeFakeSupabase>
  let exerciseIds: Record<string, string>

  beforeEach(async () => {
    db = seedDb()
    supabase = makeFakeSupabase(db, fakeOpts())
    const started = await startWorkout(supabase as any, 'user-1', 'Monday')
    if (!started.ok) throw new Error('setup failed')
    exerciseIds = Object.fromEntries(started.data.bundle.exercises.map(e => [e.exercise_id!, e.id]))
  })

  it('skips an exercise with a reason, without deleting the row', async () => {
    const result = await skipExercise(supabase as any, 'user-1', exerciseIds.plank, 'Knee soreness')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.status).toBe('skipped')
    expect(result.data.skipped_reason).toBe('Knee soreness')
    expect(db.workout_session_exercises.find(e => e.id === exerciseIds.plank)).toBeDefined()
  })

  it('completes an exercise even with zero logged sets', async () => {
    const result = await completeExercise(supabase as any, 'user-1', exerciseIds.pushup)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.status).toBe('completed')
  })
})

describe('completeWorkout / abandonWorkout', () => {
  let db: FakeDB
  let supabase: ReturnType<typeof makeFakeSupabase>
  let sessionId: string
  let exerciseIds: Record<string, string>

  beforeEach(async () => {
    db = seedDb()
    supabase = makeFakeSupabase(db, fakeOpts())
    const started = await startWorkout(supabase as any, 'user-1', 'Monday')
    if (!started.ok) throw new Error('setup failed')
    sessionId = started.data.bundle.session.id
    exerciseIds = Object.fromEntries(started.data.bundle.exercises.map(e => [e.exercise_id!, e.id]))
  })

  it('completes a workout even when an exercise was skipped', async () => {
    await skipExercise(supabase as any, 'user-1', exerciseIds.farmer_carry, 'No kettlebells today')
    const result = await completeWorkout(supabase as any, 'user-1', sessionId)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.session.status).toBe('completed')
    expect(result.data.session.completed_at).not.toBeNull()
  })

  it('completing an already-completed workout is idempotent', async () => {
    await completeWorkout(supabase as any, 'user-1', sessionId)
    const second = await completeWorkout(supabase as any, 'user-1', sessionId)
    expect(second.ok).toBe(true)
    if (!second.ok) return
    expect(second.data.alreadyDone).toBe(true)
  })

  it('cannot complete an already-abandoned workout', async () => {
    await abandonWorkout(supabase as any, 'user-1', sessionId)
    const result = await completeWorkout(supabase as any, 'user-1', sessionId)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.code).toBe('SESSION_NOT_ACTIVE')
  })

  it('abandons a workout without deleting the session or its sets', async () => {
    await logSet(supabase as any, 'user-1', { sessionExerciseId: exerciseIds.barbell_bench_press, setNumber: 1, actualLoad: 60, actualReps: 8 })
    const result = await abandonWorkout(supabase as any, 'user-1', sessionId)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.session.status).toBe('abandoned')
    expect(result.data.session.abandoned_at).not.toBeNull()
    expect(db.workout_sessions.find(s => s.id === sessionId)).toBeDefined()
    expect(db.workout_sets.filter(s => s.session_exercise_id === exerciseIds.barbell_bench_press)).toHaveLength(1)
  })

  it('cannot abandon an already-completed workout', async () => {
    await completeWorkout(supabase as any, 'user-1', sessionId)
    const result = await abandonWorkout(supabase as any, 'user-1', sessionId)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.code).toBe('SESSION_NOT_ACTIVE')
  })

  it('a wrong user cannot complete or abandon another member\'s workout', async () => {
    const completeResult = await completeWorkout(supabase as any, 'user-2', sessionId)
    expect(completeResult.ok).toBe(false)
    if (!completeResult.ok) expect(completeResult.code).toBe('SESSION_NOT_FOUND')

    const abandonResult = await abandonWorkout(supabase as any, 'user-2', sessionId)
    expect(abandonResult.ok).toBe(false)
    if (!abandonResult.ok) expect(abandonResult.code).toBe('SESSION_NOT_FOUND')

    expect(db.workout_sessions.find(s => s.id === sessionId)?.status).toBe('in_progress')
  })
})

describe('plan regeneration during an active workout (Part 14 — critical proof)', () => {
  it('mutating the current plan after starting a workout never changes the already-active session', async () => {
    const db = seedDb()
    const supabase = makeFakeSupabase(db, fakeOpts())

    const started = await startWorkout(supabase as any, 'user-1', 'Monday')
    expect(started.ok).toBe(true)
    if (!started.ok) return
    const originalBench = started.data.bundle.exercises.find(e => e.exercise_id === 'barbell_bench_press')!
    expect(originalBench.prescription.reps).toBe('8-10')

    // Simulate VYRA/regeneration replacing the member's current plan content
    // in place — the exact same plans row id, brand new content.
    db.plans[0].workout_plan = buildPlanJson({
      generatedAt: NOW,
      splitA: [rx('barbell_bench_press', 'Barbell Bench Press', { reps: '3-5', sets: 5 })],
    })

    const active = await getActiveWorkout(supabase as any, 'user-1')
    expect(active.ok).toBe(true)
    if (!active.ok || !active.data) return
    const stillOriginal = active.data.exercises.find(e => e.exercise_id === 'barbell_bench_press')!
    expect(stillOriginal.prescription.reps).toBe('8-10') // NOT '3-5' — the snapshot never re-reads plans
    expect(stillOriginal.prescription.sets).toBe(3)
    expect(active.data.exercises.map(e => e.exercise_id)).toEqual(['barbell_bench_press', 'pushup', 'plank', 'farmer_carry']) // pushup/plank/farmer_carry not dropped either
  })
})

describe('getWorkoutHistory / getWorkoutSession', () => {
  let db: FakeDB
  let supabase: ReturnType<typeof makeFakeSupabase>

  beforeEach(() => { db = seedDb(); supabase = makeFakeSupabase(db, fakeOpts()) })

  it('lists completed/abandoned workouts with exercise counts, excluding the active one', async () => {
    const started = await startWorkout(supabase as any, 'user-1', 'Monday')
    if (!started.ok) throw new Error('setup failed')
    await completeExercise(supabase as any, 'user-1', started.data.bundle.exercises[0].id)
    await completeWorkout(supabase as any, 'user-1', started.data.bundle.session.id)

    const history = await getWorkoutHistory(supabase as any, 'user-1')
    expect(history.ok).toBe(true)
    if (!history.ok) return
    expect(history.data).toHaveLength(1)
    expect(history.data[0].status).toBe('completed')
    expect(history.data[0].exerciseCount).toBe(4)
    expect(history.data[0].completedExerciseCount).toBe(1)
  })

  it('a historical session keeps its original prescription even after the plan later changes', async () => {
    const started = await startWorkout(supabase as any, 'user-1', 'Monday')
    if (!started.ok) throw new Error('setup failed')
    await completeWorkout(supabase as any, 'user-1', started.data.bundle.session.id)

    db.plans[0].workout_plan = buildPlanJson({ generatedAt: NOW, splitA: [rx('barbell_bench_press', 'Barbell Bench Press', { reps: '1RM test', sets: 1 })] })

    const historical = await getWorkoutSession(supabase as any, 'user-1', started.data.bundle.session.id)
    expect(historical.ok).toBe(true)
    if (!historical.ok) return
    const bench = historical.data.exercises.find(e => e.exercise_id === 'barbell_bench_press')!
    expect(bench.prescription.reps).toBe('8-10')
  })

  it('a wrong user cannot read another member\'s workout session', async () => {
    const started = await startWorkout(supabase as any, 'user-1', 'Monday')
    if (!started.ok) throw new Error('setup failed')
    const result = await getWorkoutSession(supabase as any, 'user-2', started.data.bundle.session.id)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.code).toBe('SESSION_NOT_FOUND')
  })
})

describe('getPreviousPerformance (Phase 2D)', () => {
  it('returns the most recent COMPLETED prior instance of each exercise, keyed by exercise_id', async () => {
    const db = seedDb()
    const supabase = makeFakeSupabase(db, fakeOpts())

    // Older completed workout — bench 60kg x8. The fake DB client (unlike
    // real Postgres) has no `default now()` for started_at, so it's stamped
    // explicitly here to make "most recent" order deterministic.
    const first = await startWorkout(supabase as any, 'user-1', 'Monday')
    if (!first.ok) throw new Error('setup failed')
    db.workout_sessions.find((s: any) => s.id === first.data.bundle.session.id)!.started_at = '2026-01-01T00:00:00Z'
    const firstBench = first.data.bundle.exercises.find(e => e.exercise_id === 'barbell_bench_press')!
    await logSet(supabase as any, 'user-1', { sessionExerciseId: firstBench.id, setNumber: 1, actualLoad: 60, actualReps: 8 })
    await completeWorkout(supabase as any, 'user-1', first.data.bundle.session.id)

    // Newer completed workout — bench 65kg x6 (this is the one that should win).
    const second = await startWorkout(supabase as any, 'user-1', 'Monday')
    if (!second.ok) throw new Error('setup failed')
    db.workout_sessions.find((s: any) => s.id === second.data.bundle.session.id)!.started_at = '2026-01-08T00:00:00Z'
    const secondBench = second.data.bundle.exercises.find(e => e.exercise_id === 'barbell_bench_press')!
    await logSet(supabase as any, 'user-1', { sessionExerciseId: secondBench.id, setNumber: 1, actualLoad: 65, actualReps: 6 })
    await completeWorkout(supabase as any, 'user-1', second.data.bundle.session.id)

    const result = await getPreviousPerformance(supabase as any, 'user-1', ['barbell_bench_press', 'pushup'])
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.barbell_bench_press).toHaveLength(1)
    expect(result.data.barbell_bench_press[0].actual_load).toBe(65)
    expect(result.data.pushup ?? []).toEqual([]) // never logged before — no invented data
  })

  it('returns an empty map when the member has no completed workout history', async () => {
    const db = seedDb()
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await getPreviousPerformance(supabase as any, 'user-1', ['barbell_bench_press'])
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data).toEqual({})
  })

  it('does not leak another member\'s workout history', async () => {
    const db = seedDb()
    const supabase = makeFakeSupabase(db, fakeOpts())
    const first = await startWorkout(supabase as any, 'user-1', 'Monday')
    if (!first.ok) throw new Error('setup failed')
    const bench = first.data.bundle.exercises.find(e => e.exercise_id === 'barbell_bench_press')!
    await logSet(supabase as any, 'user-1', { sessionExerciseId: bench.id, setNumber: 1, actualLoad: 60, actualReps: 8 })
    await completeWorkout(supabase as any, 'user-1', first.data.bundle.session.id)

    const result = await getPreviousPerformance(supabase as any, 'user-2', ['barbell_bench_press'])
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data).toEqual({})
  })
})

describe('validateSetDataForModality (pure business logic)', () => {
  it('load_reps requires both load and reps, and rejects a stray duration', () => {
    expect(validateSetDataForModality('load_reps', { actualLoad: 20, actualReps: 10 }).ok).toBe(true)
    expect(validateSetDataForModality('load_reps', { actualReps: 10 }).ok).toBe(false)
    expect(validateSetDataForModality('load_reps', { actualLoad: 20 }).ok).toBe(false)
    expect(validateSetDataForModality('load_reps', { actualLoad: 20, actualReps: 10, actualDurationSeconds: 5 }).ok).toBe(false)
  })

  it('reps_only requires reps and forbids load', () => {
    expect(validateSetDataForModality('reps_only', { actualReps: 12 }).ok).toBe(true)
    expect(validateSetDataForModality('reps_only', {}).ok).toBe(false)
    expect(validateSetDataForModality('reps_only', { actualReps: 12, actualLoad: 0 }).ok).toBe(false)
  })

  it('duration requires duration and forbids load/reps', () => {
    expect(validateSetDataForModality('duration', { actualDurationSeconds: 60 }).ok).toBe(true)
    expect(validateSetDataForModality('duration', {}).ok).toBe(false)
    expect(validateSetDataForModality('duration', { actualDurationSeconds: 60, actualReps: 1 }).ok).toBe(false)
  })

  it('load_duration requires load and duration, and forbids reps', () => {
    expect(validateSetDataForModality('load_duration', { actualLoad: 24, actualDurationSeconds: 40 }).ok).toBe(true)
    expect(validateSetDataForModality('load_duration', { actualLoad: 24 }).ok).toBe(false)
    expect(validateSetDataForModality('load_duration', { actualDurationSeconds: 40 }).ok).toBe(false)
    expect(validateSetDataForModality('load_duration', { actualLoad: 24, actualDurationSeconds: 40, actualReps: 1 }).ok).toBe(false)
  })

  it('rejects negative values regardless of modality', () => {
    expect(validateSetDataForModality('load_reps', { actualLoad: -1, actualReps: 5 }).ok).toBe(false)
    expect(validateSetDataForModality('reps_only', { actualReps: -1 }).ok).toBe(false)
    expect(validateSetDataForModality('duration', { actualDurationSeconds: -1 }).ok).toBe(false)
  })
})

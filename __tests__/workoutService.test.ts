import { describe, it, expect, beforeEach } from 'vitest'
import { makeFakeSupabase, type FakeDB } from './testUtils'
import {
  startWorkout, getActiveWorkout, logSet, editSet, deleteSet,
  skipExercise, completeExercise, completeWorkout, abandonWorkout,
  getWorkoutHistory, getWorkoutSession, validateSetDataForModality, getPreviousPerformance,
  getExercisePerformanceHistory, getTrainingSummary,
} from '@/lib/services/workout'

// Phase 2E — Gym plan fixtures, gym_v1 shaped (lib/gym/planSchema.ts),
// using the SAME real exerciseLibrary catalog ids as the Individual
// fixtures below (rx/buildPlanJson) so tracking_modality resolution is
// exercised identically end-to-end for both audiences.
function gx(exerciseId: string, name: string, overrides: Record<string, unknown> = {}) {
  return {
    exercise_id: exerciseId,
    name,
    sets: 3,
    reps: '8-10',
    rest_seconds: 90,
    cue: 'Keep tension throughout.',
    muscle_group: 'Chest',
    ...overrides,
  }
}

function buildGymPlanJson(opts: { exercises?: ReturnType<typeof gx>[] } = {}) {
  const exercises = opts.exercises ?? [
    gx('barbell_bench_press', 'Barbell Bench Press'),
    gx('pushup', 'Push-Up', { muscle_group: 'Chest' }),
    gx('plank', 'Plank', { reps: '45 sec', muscle_group: 'Core' }),
    gx('farmer_carry', "Farmer's Carry", { reps: '40 sec', muscle_group: 'Grip' }),
  ]
  return JSON.stringify({
    format: 'gym_v1',
    plan_name: 'Gym Test Plan',
    overview: 'A test plan.',
    days: [{ day: 'Monday', focus: 'Full Body', exercises }],
    weekly_notes: 'Progress weekly.',
    progression: 'Add load when top reps hit.',
  })
}

const LEGACY_GYM_PLAN_JSON = JSON.stringify({
  plan_name: 'Old Free-Text Plan',
  overview: 'Legacy plan.',
  days: [{ day: 'Monday', focus: 'Full Body', exercises: [{ name: 'Bench Press', sets: 3, reps: '8-10', rest: '90s', cue: 'x', muscle_group: 'Chest' }] }],
})

function seedGymDb(): FakeDB {
  return {
    profiles: [
      // A dual-context identity: SAME user_id, two separate profile rows —
      // exactly the Part 15/21-5 scenario ("multi-context identity resolves
      // correct profile").
      { id: 'profile-1', user_id: 'user-1', gym_id: null, audience: 'individual' },
      { id: 'gym-profile-1', user_id: 'user-1', gym_id: 'gym-a', audience: 'gym', role: 'member' },
      { id: 'gym-profile-2', user_id: 'user-2', gym_id: 'gym-a', audience: 'gym', role: 'member' },
      // Same gym_id as gym-profile-1/2, but NOT role='member' — Part 16/21-3/21-4.
      { id: 'gym-owner-profile', user_id: 'user-owner', gym_id: 'gym-a', audience: 'gym', role: 'gym_owner' },
      { id: 'gym-trainer-profile', user_id: 'user-trainer', gym_id: 'gym-a', audience: 'gym', role: 'trainer' },
    ],
    plans: [
      { id: 'plan-1', member_id: 'profile-1', workout_plan: buildPlanJson({ generatedAt: NOW }), generated_at: NOW, is_current: true },
      { id: 'gym-plan-1', member_id: 'gym-profile-1', workout_plan: buildGymPlanJson(), generated_at: NOW, is_current: true },
      { id: 'gym-plan-2', member_id: 'gym-profile-2', workout_plan: buildGymPlanJson(), generated_at: NOW, is_current: true },
    ],
    workout_sessions: [],
    workout_session_exercises: [],
    workout_sets: [],
  }
}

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
    const result = await startWorkout(supabase as any, 'user-1', 'individual', 'Monday')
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
    const result = await startWorkout(supabase as any, 'user-1', 'individual', 'Monday')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const pushup = result.data.bundle.exercises.find(e => e.exercise_id === 'pushup')!
    expect(pushup.tracking_modality).toBe('reps_only')
  })

  it('snapshots a duration exercise', async () => {
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await startWorkout(supabase as any, 'user-1', 'individual', 'Monday')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const plank = result.data.bundle.exercises.find(e => e.exercise_id === 'plank')!
    expect(plank.tracking_modality).toBe('duration')
  })

  it('snapshots a load_duration exercise (Farmer Carry)', async () => {
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await startWorkout(supabase as any, 'user-1', 'individual', 'Monday')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const carry = result.data.bundle.exercises.find(e => e.exercise_id === 'farmer_carry')!
    expect(carry.tracking_modality).toBe('load_duration')
  })

  it('a second Start Workout call resumes the same session instead of creating a duplicate', async () => {
    const supabase = makeFakeSupabase(db, fakeOpts())
    const first = await startWorkout(supabase as any, 'user-1', 'individual', 'Monday')
    expect(first.ok).toBe(true)
    if (!first.ok) return

    const second = await startWorkout(supabase as any, 'user-1', 'individual', 'Monday')
    expect(second.ok).toBe(true)
    if (!second.ok) return
    expect(second.data.resumed).toBe(true)
    expect(second.data.bundle.session.id).toBe(first.data.bundle.session.id)
    expect(db.workout_sessions).toHaveLength(1)
  })

  it('rejects a day that is not in the current plan', async () => {
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await startWorkout(supabase as any, 'user-1', 'individual', 'Friday')
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.code).toBe('INVALID_DAY')
  })

  it('rejects starting when there is no current plan', async () => {
    db.plans = []
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await startWorkout(supabase as any, 'user-1', 'individual', 'Monday')
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.code).toBe('NO_WORKOUT_PLAN')
  })

  it('rejects an exercise_id that has fallen out of the catalog, without creating an orphan session', async () => {
    db = seedDb({ splitA: [rx('not_a_real_exercise', 'Mystery Move')] })
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await startWorkout(supabase as any, 'user-1', 'individual', 'Monday')
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.code).toBe('INVALID_EXERCISE')
    expect(db.workout_sessions).toHaveLength(0)
  })

  it('rejects an unauthenticated / non-Individual identity', async () => {
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await startWorkout(supabase as any, 'no-such-user', 'individual', 'Monday')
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
    const result = await getActiveWorkout(supabase as any, 'user-1', 'individual')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data).toBeNull()
  })

  it('resumes an active workout with exercises and sets in order', async () => {
    const supabase = makeFakeSupabase(db, fakeOpts())
    const started = await startWorkout(supabase as any, 'user-1', 'individual', 'Monday')
    expect(started.ok).toBe(true)
    if (!started.ok) return
    const bench = started.data.bundle.exercises.find(e => e.exercise_id === 'barbell_bench_press')!

    await logSet(supabase as any, 'user-1', 'individual', { sessionExerciseId: bench.id, setNumber: 2, actualLoad: 60, actualReps: 8 })
    await logSet(supabase as any, 'user-1', 'individual', { sessionExerciseId: bench.id, setNumber: 1, actualLoad: 55, actualReps: 8 })

    const result = await getActiveWorkout(supabase as any, 'user-1', 'individual')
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
    const started = await startWorkout(supabase as any, 'user-1', 'individual', 'Monday')
    if (!started.ok) throw new Error('setup failed')
    exerciseIds = Object.fromEntries(started.data.bundle.exercises.map(e => [e.exercise_id!, e.id]))
  })

  it('logs a load_reps set', async () => {
    const result = await logSet(supabase as any, 'user-1', 'individual', { sessionExerciseId: exerciseIds.barbell_bench_press, setNumber: 1, actualLoad: 60, actualReps: 8 })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.actual_load).toBe(60)
    expect(result.data.actual_reps).toBe(8)
    expect(result.data.actual_duration_seconds).toBeNull()
  })

  it('logs a reps_only set with no load field', async () => {
    const result = await logSet(supabase as any, 'user-1', 'individual', { sessionExerciseId: exerciseIds.pushup, setNumber: 1, actualReps: 20 })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.actual_reps).toBe(20)
    expect(result.data.actual_load).toBeNull()
  })

  it('logs a duration set', async () => {
    const result = await logSet(supabase as any, 'user-1', 'individual', { sessionExerciseId: exerciseIds.plank, setNumber: 1, actualDurationSeconds: 45 })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.actual_duration_seconds).toBe(45)
    expect(result.data.actual_load).toBeNull()
    expect(result.data.actual_reps).toBeNull()
  })

  it('logs a load_duration set (Farmer Carry) with reps left null', async () => {
    const result = await logSet(supabase as any, 'user-1', 'individual', { sessionExerciseId: exerciseIds.farmer_carry, setNumber: 1, actualLoad: 24, actualDurationSeconds: 40 })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.actual_load).toBe(24)
    expect(result.data.actual_duration_seconds).toBe(40)
    expect(result.data.actual_reps).toBeNull()
  })

  it('rejects load_reps data missing reps', async () => {
    const result = await logSet(supabase as any, 'user-1', 'individual', { sessionExerciseId: exerciseIds.barbell_bench_press, setNumber: 1, actualLoad: 60 })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.code).toBe('INVALID_MODALITY_DATA')
  })

  it('rejects a fake 0kg load on a reps_only exercise', async () => {
    const result = await logSet(supabase as any, 'user-1', 'individual', { sessionExerciseId: exerciseIds.pushup, setNumber: 1, actualReps: 20, actualLoad: 0 })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.code).toBe('INVALID_MODALITY_DATA')
  })

  it('rejects a negative value', async () => {
    const result = await logSet(supabase as any, 'user-1', 'individual', { sessionExerciseId: exerciseIds.plank, setNumber: 1, actualDurationSeconds: -5 })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.code).toBe('INVALID_MODALITY_DATA')
  })

  it('a duplicate set submission converges on one row (retry-safe), reflecting the latest values', async () => {
    await logSet(supabase as any, 'user-1', 'individual', { sessionExerciseId: exerciseIds.barbell_bench_press, setNumber: 1, actualLoad: 60, actualReps: 8 })
    const retry = await logSet(supabase as any, 'user-1', 'individual', { sessionExerciseId: exerciseIds.barbell_bench_press, setNumber: 1, actualLoad: 62.5, actualReps: 7 })
    expect(retry.ok).toBe(true)
    if (!retry.ok) return
    expect(retry.data.actual_load).toBe(62.5)
    expect(retry.data.actual_reps).toBe(7)
    expect(db.workout_sets.filter(s => s.session_exercise_id === exerciseIds.barbell_bench_press)).toHaveLength(1)
  })

  it('allows extra sets beyond the prescribed count of 3', async () => {
    for (let n = 1; n <= 4; n++) {
      const r = await logSet(supabase as any, 'user-1', 'individual', { sessionExerciseId: exerciseIds.barbell_bench_press, setNumber: n, actualLoad: 60, actualReps: 8 })
      expect(r.ok).toBe(true)
    }
    expect(db.workout_sets.filter(s => s.session_exercise_id === exerciseIds.barbell_bench_press)).toHaveLength(4)
  })

  it('allows fewer sets than prescribed (only 2 of 3 logged)', async () => {
    await logSet(supabase as any, 'user-1', 'individual', { sessionExerciseId: exerciseIds.barbell_bench_press, setNumber: 1, actualLoad: 60, actualReps: 8 })
    await logSet(supabase as any, 'user-1', 'individual', { sessionExerciseId: exerciseIds.barbell_bench_press, setNumber: 2, actualLoad: 60, actualReps: 8 })
    expect(db.workout_sets.filter(s => s.session_exercise_id === exerciseIds.barbell_bench_press)).toHaveLength(2)
    const complete = await completeExercise(supabase as any, 'user-1', 'individual', exerciseIds.barbell_bench_press)
    expect(complete.ok).toBe(true) // performance records reality, not the prescription
  })

  it('rejects logging a set once the workout is no longer active', async () => {
    const { data: session } = await (supabase as any).from('workout_sessions').select('*').eq('member_id', 'profile-1').eq('status', 'in_progress').maybeSingle()
    await abandonWorkout(supabase as any, 'user-1', 'individual', session.id)
    const result = await logSet(supabase as any, 'user-1', 'individual', { sessionExerciseId: exerciseIds.barbell_bench_press, setNumber: 1, actualLoad: 60, actualReps: 8 })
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
    const started = await startWorkout(supabase as any, 'user-1', 'individual', 'Monday')
    if (!started.ok) throw new Error('setup failed')
    benchExerciseId = started.data.bundle.exercises.find(e => e.exercise_id === 'barbell_bench_press')!.id
    const logged = await logSet(supabase as any, 'user-1', 'individual', { sessionExerciseId: benchExerciseId, setNumber: 1, actualLoad: 60, actualReps: 8 })
    if (!logged.ok) throw new Error('setup failed')
    setId = logged.data.id
  })

  it('edits a set, preserving fields not included in the patch', async () => {
    const result = await editSet(supabase as any, 'user-1', 'individual', setId, { actualLoad: 65 })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.actual_load).toBe(65)
    expect(result.data.actual_reps).toBe(8) // untouched
  })

  it('rejects an edit that would produce invalid modality data', async () => {
    const result = await editSet(supabase as any, 'user-1', 'individual', setId, { actualReps: null })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.code).toBe('INVALID_MODALITY_DATA')
  })

  it('deletes a set', async () => {
    const result = await deleteSet(supabase as any, 'user-1', 'individual', setId)
    expect(result.ok).toBe(true)
    expect(db.workout_sets.find(s => s.id === setId)).toBeUndefined()
  })

  it('a wrong user cannot edit or delete another member\'s set', async () => {
    const editResult = await editSet(supabase as any, 'user-2', 'individual', setId, { actualLoad: 999 })
    expect(editResult.ok).toBe(false)
    if (!editResult.ok) expect(editResult.code).toBe('SET_NOT_FOUND')

    const deleteResult = await deleteSet(supabase as any, 'user-2', 'individual', setId)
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
    const started = await startWorkout(supabase as any, 'user-1', 'individual', 'Monday')
    if (!started.ok) throw new Error('setup failed')
    exerciseIds = Object.fromEntries(started.data.bundle.exercises.map(e => [e.exercise_id!, e.id]))
  })

  it('skips an exercise with a reason, without deleting the row', async () => {
    const result = await skipExercise(supabase as any, 'user-1', 'individual', exerciseIds.plank, 'Knee soreness')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.status).toBe('skipped')
    expect(result.data.skipped_reason).toBe('Knee soreness')
    expect(db.workout_session_exercises.find(e => e.id === exerciseIds.plank)).toBeDefined()
  })

  it('completes an exercise even with zero logged sets', async () => {
    const result = await completeExercise(supabase as any, 'user-1', 'individual', exerciseIds.pushup)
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
    const started = await startWorkout(supabase as any, 'user-1', 'individual', 'Monday')
    if (!started.ok) throw new Error('setup failed')
    sessionId = started.data.bundle.session.id
    exerciseIds = Object.fromEntries(started.data.bundle.exercises.map(e => [e.exercise_id!, e.id]))
  })

  it('completes a workout even when an exercise was skipped', async () => {
    await skipExercise(supabase as any, 'user-1', 'individual', exerciseIds.farmer_carry, 'No kettlebells today')
    const result = await completeWorkout(supabase as any, 'user-1', 'individual', sessionId)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.session.status).toBe('completed')
    expect(result.data.session.completed_at).not.toBeNull()
  })

  it('completing an already-completed workout is idempotent', async () => {
    await completeWorkout(supabase as any, 'user-1', 'individual', sessionId)
    const second = await completeWorkout(supabase as any, 'user-1', 'individual', sessionId)
    expect(second.ok).toBe(true)
    if (!second.ok) return
    expect(second.data.alreadyDone).toBe(true)
  })

  it('cannot complete an already-abandoned workout', async () => {
    await abandonWorkout(supabase as any, 'user-1', 'individual', sessionId)
    const result = await completeWorkout(supabase as any, 'user-1', 'individual', sessionId)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.code).toBe('SESSION_NOT_ACTIVE')
  })

  it('abandons a workout without deleting the session or its sets', async () => {
    await logSet(supabase as any, 'user-1', 'individual', { sessionExerciseId: exerciseIds.barbell_bench_press, setNumber: 1, actualLoad: 60, actualReps: 8 })
    const result = await abandonWorkout(supabase as any, 'user-1', 'individual', sessionId)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.session.status).toBe('abandoned')
    expect(result.data.session.abandoned_at).not.toBeNull()
    expect(db.workout_sessions.find(s => s.id === sessionId)).toBeDefined()
    expect(db.workout_sets.filter(s => s.session_exercise_id === exerciseIds.barbell_bench_press)).toHaveLength(1)
  })

  it('cannot abandon an already-completed workout', async () => {
    await completeWorkout(supabase as any, 'user-1', 'individual', sessionId)
    const result = await abandonWorkout(supabase as any, 'user-1', 'individual', sessionId)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.code).toBe('SESSION_NOT_ACTIVE')
  })

  it('a wrong user cannot complete or abandon another member\'s workout', async () => {
    const completeResult = await completeWorkout(supabase as any, 'user-2', 'individual', sessionId)
    expect(completeResult.ok).toBe(false)
    if (!completeResult.ok) expect(completeResult.code).toBe('SESSION_NOT_FOUND')

    const abandonResult = await abandonWorkout(supabase as any, 'user-2', 'individual', sessionId)
    expect(abandonResult.ok).toBe(false)
    if (!abandonResult.ok) expect(abandonResult.code).toBe('SESSION_NOT_FOUND')

    expect(db.workout_sessions.find(s => s.id === sessionId)?.status).toBe('in_progress')
  })
})

describe('plan regeneration during an active workout (Part 14 â€” critical proof)', () => {
  it('mutating the current plan after starting a workout never changes the already-active session', async () => {
    const db = seedDb()
    const supabase = makeFakeSupabase(db, fakeOpts())

    const started = await startWorkout(supabase as any, 'user-1', 'individual', 'Monday')
    expect(started.ok).toBe(true)
    if (!started.ok) return
    const originalBench = started.data.bundle.exercises.find(e => e.exercise_id === 'barbell_bench_press')!
    expect(originalBench.prescription.reps).toBe('8-10')

    // Simulate VYRA/regeneration replacing the member's current plan content
    // in place â€” the exact same plans row id, brand new content.
    db.plans[0].workout_plan = buildPlanJson({
      generatedAt: NOW,
      splitA: [rx('barbell_bench_press', 'Barbell Bench Press', { reps: '3-5', sets: 5 })],
    })

    const active = await getActiveWorkout(supabase as any, 'user-1', 'individual')
    expect(active.ok).toBe(true)
    if (!active.ok || !active.data) return
    const stillOriginal = active.data.exercises.find(e => e.exercise_id === 'barbell_bench_press')!
    expect(stillOriginal.prescription.reps).toBe('8-10') // NOT '3-5' â€” the snapshot never re-reads plans
    expect(stillOriginal.prescription.sets).toBe(3)
    expect(active.data.exercises.map(e => e.exercise_id)).toEqual(['barbell_bench_press', 'pushup', 'plank', 'farmer_carry']) // pushup/plank/farmer_carry not dropped either
  })
})

describe('getWorkoutHistory / getWorkoutSession', () => {
  let db: FakeDB
  let supabase: ReturnType<typeof makeFakeSupabase>

  beforeEach(() => { db = seedDb(); supabase = makeFakeSupabase(db, fakeOpts()) })

  it('lists completed/abandoned workouts with exercise counts, excluding the active one', async () => {
    const started = await startWorkout(supabase as any, 'user-1', 'individual', 'Monday')
    if (!started.ok) throw new Error('setup failed')
    await completeExercise(supabase as any, 'user-1', 'individual', started.data.bundle.exercises[0].id)
    await completeWorkout(supabase as any, 'user-1', 'individual', started.data.bundle.session.id)

    const history = await getWorkoutHistory(supabase as any, 'user-1', 'individual')
    expect(history.ok).toBe(true)
    if (!history.ok) return
    expect(history.data).toHaveLength(1)
    expect(history.data[0].status).toBe('completed')
    expect(history.data[0].exerciseCount).toBe(4)
    expect(history.data[0].completedExerciseCount).toBe(1)
  })

  it('a historical session keeps its original prescription even after the plan later changes', async () => {
    const started = await startWorkout(supabase as any, 'user-1', 'individual', 'Monday')
    if (!started.ok) throw new Error('setup failed')
    await completeWorkout(supabase as any, 'user-1', 'individual', started.data.bundle.session.id)

    db.plans[0].workout_plan = buildPlanJson({ generatedAt: NOW, splitA: [rx('barbell_bench_press', 'Barbell Bench Press', { reps: '1RM test', sets: 1 })] })

    const historical = await getWorkoutSession(supabase as any, 'user-1', 'individual', started.data.bundle.session.id)
    expect(historical.ok).toBe(true)
    if (!historical.ok) return
    const bench = historical.data.exercises.find(e => e.exercise_id === 'barbell_bench_press')!
    expect(bench.prescription.reps).toBe('8-10')
  })

  it('a wrong user cannot read another member\'s workout session', async () => {
    const started = await startWorkout(supabase as any, 'user-1', 'individual', 'Monday')
    if (!started.ok) throw new Error('setup failed')
    const result = await getWorkoutSession(supabase as any, 'user-2', 'individual', started.data.bundle.session.id)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.code).toBe('SESSION_NOT_FOUND')
  })
})

describe('getPreviousPerformance (Phase 2D)', () => {
  it('returns the most recent COMPLETED prior instance of each exercise, keyed by exercise_id', async () => {
    const db = seedDb()
    const supabase = makeFakeSupabase(db, fakeOpts())

    // Older completed workout â€” bench 60kg x8. The fake DB client (unlike
    // real Postgres) has no `default now()` for started_at, so it's stamped
    // explicitly here to make "most recent" order deterministic.
    const first = await startWorkout(supabase as any, 'user-1', 'individual', 'Monday')
    if (!first.ok) throw new Error('setup failed')
    db.workout_sessions.find((s: any) => s.id === first.data.bundle.session.id)!.started_at = '2026-01-01T00:00:00Z'
    const firstBench = first.data.bundle.exercises.find(e => e.exercise_id === 'barbell_bench_press')!
    await logSet(supabase as any, 'user-1', 'individual', { sessionExerciseId: firstBench.id, setNumber: 1, actualLoad: 60, actualReps: 8 })
    await completeWorkout(supabase as any, 'user-1', 'individual', first.data.bundle.session.id)

    // Newer completed workout â€” bench 65kg x6 (this is the one that should win).
    const second = await startWorkout(supabase as any, 'user-1', 'individual', 'Monday')
    if (!second.ok) throw new Error('setup failed')
    db.workout_sessions.find((s: any) => s.id === second.data.bundle.session.id)!.started_at = '2026-01-08T00:00:00Z'
    const secondBench = second.data.bundle.exercises.find(e => e.exercise_id === 'barbell_bench_press')!
    await logSet(supabase as any, 'user-1', 'individual', { sessionExerciseId: secondBench.id, setNumber: 1, actualLoad: 65, actualReps: 6 })
    await completeWorkout(supabase as any, 'user-1', 'individual', second.data.bundle.session.id)

    const result = await getPreviousPerformance(supabase as any, 'user-1', 'individual', ['barbell_bench_press', 'pushup'])
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.barbell_bench_press).toHaveLength(1)
    expect(result.data.barbell_bench_press[0].actual_load).toBe(65)
    expect(result.data.pushup ?? []).toEqual([]) // never logged before â€” no invented data
  })

  it('returns an empty map when the member has no completed workout history', async () => {
    const db = seedDb()
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await getPreviousPerformance(supabase as any, 'user-1', 'individual', ['barbell_bench_press'])
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data).toEqual({})
  })

  it('does not leak another member\'s workout history', async () => {
    const db = seedDb()
    const supabase = makeFakeSupabase(db, fakeOpts())
    const first = await startWorkout(supabase as any, 'user-1', 'individual', 'Monday')
    if (!first.ok) throw new Error('setup failed')
    const bench = first.data.bundle.exercises.find(e => e.exercise_id === 'barbell_bench_press')!
    await logSet(supabase as any, 'user-1', 'individual', { sessionExerciseId: bench.id, setNumber: 1, actualLoad: 60, actualReps: 8 })
    await completeWorkout(supabase as any, 'user-1', 'individual', first.data.bundle.session.id)

    const result = await getPreviousPerformance(supabase as any, 'user-2', 'individual', ['barbell_bench_press'])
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

// ============================================================
// Phase 2E — Gym member workout logging (shared engine, context-resolved).
// ============================================================

describe('Phase 2E — workout context resolution (Part 3/15/21 items 1-5)', () => {
  let db: FakeDB
  let supabase: ReturnType<typeof makeFakeSupabase>
  beforeEach(() => { db = seedGymDb(); supabase = makeFakeSupabase(db, fakeOpts()) })

  it('context "individual" resolves the Individual profile, not any Gym row', async () => {
    const result = await startWorkout(supabase as any, 'user-1', 'individual', 'Monday')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.bundle.session.member_id).toBe('profile-1')
    expect(result.data.bundle.session.audience).toBe('individual')
  })

  it('context "gym" resolves the Gym member profile, not the Individual row', async () => {
    const result = await startWorkout(supabase as any, 'user-1', 'gym', 'Monday')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.bundle.session.member_id).toBe('gym-profile-1')
    expect(result.data.bundle.session.audience).toBe('gym')
  })

  it('a gym_owner role cannot resolve as a workout-logging member (Part 21-3)', async () => {
    const result = await startWorkout(supabase as any, 'user-owner', 'gym', 'Monday')
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.code).toBe('UNAUTHORIZED')
  })

  it('a trainer role cannot resolve as a workout-logging member (Part 21-4)', async () => {
    const result = await startWorkout(supabase as any, 'user-trainer', 'gym', 'Monday')
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.code).toBe('UNAUTHORIZED')
  })

  it('a dual-context identity (same user_id, two profile rows) resolves the correct profile for each request, never mixing them (Part 21-5)', async () => {
    const individualStart = await startWorkout(supabase as any, 'user-1', 'individual', 'Monday')
    const gymStart = await startWorkout(supabase as any, 'user-1', 'gym', 'Monday')
    expect(individualStart.ok).toBe(true)
    expect(gymStart.ok).toBe(true)
    if (!individualStart.ok || !gymStart.ok) return

    // Two entirely separate sessions, never merged into one "the user's session".
    expect(individualStart.data.bundle.session.id).not.toBe(gymStart.data.bundle.session.id)
    expect(individualStart.data.bundle.session.member_id).toBe('profile-1')
    expect(gymStart.data.bundle.session.member_id).toBe('gym-profile-1')

    // Reading "active workout" back under each context returns ONLY that
    // context's session — switching portal context never leaks the other's.
    const activeIndividual = await getActiveWorkout(supabase as any, 'user-1', 'individual')
    const activeGym = await getActiveWorkout(supabase as any, 'user-1', 'gym')
    expect(activeIndividual.ok && activeIndividual.data?.session.id).toBe(individualStart.data.bundle.session.id)
    expect(activeGym.ok && activeGym.data?.session.id).toBe(gymStart.data.bundle.session.id)
  })
})

describe('Phase 2E — Gym gym_v1 start/resume (Part 5/6/21 items 6-10)', () => {
  let db: FakeDB
  let supabase: ReturnType<typeof makeFakeSupabase>
  beforeEach(() => { db = seedGymDb(); supabase = makeFakeSupabase(db, fakeOpts()) })

  it('starts a gym_v1 workout, snapshotting exercise_id/tracking_modality/prescription (cue/muscle_group shape, not effort/intent)', async () => {
    const result = await startWorkout(supabase as any, 'user-1', 'gym', 'Monday')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.bundle.session.source_split).toBeNull() // Gym has no Split A/B concept
    const bench = result.data.bundle.exercises.find(e => e.exercise_id === 'barbell_bench_press')!
    expect(bench.tracking_modality).toBe('load_reps')
    expect(bench.prescription).toMatchObject({ sets: 3, reps: '8-10', rest_seconds: 90, cue: 'Keep tension throughout.', muscle_group: 'Chest' })
    expect((bench.prescription as any).effort).toBeUndefined()
  })

  it('resolves all four modalities deterministically from the canonical catalog, same as Individual', async () => {
    const result = await startWorkout(supabase as any, 'user-1', 'gym', 'Monday')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.bundle.exercises.find(e => e.exercise_id === 'barbell_bench_press')!.tracking_modality).toBe('load_reps')
    expect(result.data.bundle.exercises.find(e => e.exercise_id === 'pushup')!.tracking_modality).toBe('reps_only')
    expect(result.data.bundle.exercises.find(e => e.exercise_id === 'plank')!.tracking_modality).toBe('duration')
    expect(result.data.bundle.exercises.find(e => e.exercise_id === 'farmer_carry')!.tracking_modality).toBe('load_duration')
  })

  it('rejects a legacy (non-gym_v1) plan with LEGACY_GYM_PLAN, without guessing or fuzzy-matching, and creates no session (Part 6/21-8/21-9)', async () => {
    db.plans[1].workout_plan = LEGACY_GYM_PLAN_JSON // gym-profile-1's plan
    const result = await startWorkout(supabase as any, 'user-1', 'gym', 'Monday')
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.code).toBe('LEGACY_GYM_PLAN')
    expect(db.workout_sessions).toHaveLength(0)
  })

  it('rejects an exercise_id that does not resolve in the catalog, never silently matching by name (Part 21-9)', async () => {
    db.plans[1].workout_plan = buildGymPlanJson({ exercises: [gx('not_a_real_exercise', 'Mystery Move')] })
    const result = await startWorkout(supabase as any, 'user-1', 'gym', 'Monday')
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.code).toBe('INVALID_EXERCISE')
  })

  it('a second Start Workout call resumes the same Gym session instead of duplicating (Part 21-10)', async () => {
    const first = await startWorkout(supabase as any, 'user-1', 'gym', 'Monday')
    const second = await startWorkout(supabase as any, 'user-1', 'gym', 'Monday')
    expect(first.ok && second.ok).toBe(true)
    if (!first.ok || !second.ok) return
    expect(second.data.resumed).toBe(true)
    expect(second.data.bundle.session.id).toBe(first.data.bundle.session.id)

    const active = await getActiveWorkout(supabase as any, 'user-1', 'gym')
    expect(active.ok && active.data?.session.id).toBe(first.data.bundle.session.id)
  })
})

describe('Phase 2E — Gym set logging/edit/delete/skip/complete (Part 8/21 items 11-13)', () => {
  let db: FakeDB
  let supabase: ReturnType<typeof makeFakeSupabase>
  let exerciseIds: Record<string, string>

  beforeEach(async () => {
    db = seedGymDb()
    supabase = makeFakeSupabase(db, fakeOpts())
    const started = await startWorkout(supabase as any, 'user-1', 'gym', 'Monday')
    if (!started.ok) throw new Error('setup failed')
    exerciseIds = Object.fromEntries(started.data.bundle.exercises.map(e => [e.exercise_id!, e.id]))
  })

  it('logs a load_reps set for a Gym member', async () => {
    const result = await logSet(supabase as any, 'user-1', 'gym', { sessionExerciseId: exerciseIds.barbell_bench_press, setNumber: 1, actualLoad: 60, actualReps: 8 })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.actual_load).toBe(60)
  })

  it('logs a reps_only set for a Gym member', async () => {
    const result = await logSet(supabase as any, 'user-1', 'gym', { sessionExerciseId: exerciseIds.pushup, setNumber: 1, actualReps: 20 })
    expect(result.ok).toBe(true)
  })

  it('logs a duration set for a Gym member', async () => {
    const result = await logSet(supabase as any, 'user-1', 'gym', { sessionExerciseId: exerciseIds.plank, setNumber: 1, actualDurationSeconds: 45 })
    expect(result.ok).toBe(true)
  })

  it('logs a load_duration set for a Gym member', async () => {
    const result = await logSet(supabase as any, 'user-1', 'gym', { sessionExerciseId: exerciseIds.farmer_carry, setNumber: 1, actualLoad: 24, actualDurationSeconds: 40 })
    expect(result.ok).toBe(true)
  })

  it('edits and deletes a Gym member set', async () => {
    const logged = await logSet(supabase as any, 'user-1', 'gym', { sessionExerciseId: exerciseIds.barbell_bench_press, setNumber: 1, actualLoad: 60, actualReps: 8 })
    if (!logged.ok) throw new Error('setup failed')
    const edited = await editSet(supabase as any, 'user-1', 'gym', logged.data.id, { actualLoad: 65 })
    expect(edited.ok).toBe(true)
    expect(edited.ok && edited.data.actual_load).toBe(65)

    const deleted = await deleteSet(supabase as any, 'user-1', 'gym', logged.data.id)
    expect(deleted.ok).toBe(true)
    expect(db.workout_sets.find(s => s.id === logged.data.id)).toBeUndefined()
  })

  it('skips and completes a Gym member exercise', async () => {
    const skipped = await skipExercise(supabase as any, 'user-1', 'gym', exerciseIds.plank, 'Too fatigued')
    expect(skipped.ok).toBe(true)
    expect(skipped.ok && skipped.data.status).toBe('skipped')

    const completed = await completeExercise(supabase as any, 'user-1', 'gym', exerciseIds.pushup)
    expect(completed.ok).toBe(true)
    expect(completed.ok && completed.data.status).toBe('completed')
  })
})

describe('Phase 2E — Gym finish/abandon (Part 21 items 14-15)', () => {
  let db: FakeDB
  let supabase: ReturnType<typeof makeFakeSupabase>
  let sessionId: string

  beforeEach(async () => {
    db = seedGymDb()
    supabase = makeFakeSupabase(db, fakeOpts())
    const started = await startWorkout(supabase as any, 'user-1', 'gym', 'Monday')
    if (!started.ok) throw new Error('setup failed')
    sessionId = started.data.bundle.session.id
  })

  it('completes a Gym workout', async () => {
    const result = await completeWorkout(supabase as any, 'user-1', 'gym', sessionId)
    expect(result.ok).toBe(true)
    expect(result.ok && result.data.session.status).toBe('completed')
  })

  it('abandons a Gym workout without deleting it', async () => {
    const result = await abandonWorkout(supabase as any, 'user-1', 'gym', sessionId)
    expect(result.ok).toBe(true)
    expect(result.ok && result.data.session.status).toBe('abandoned')
    expect(db.workout_sessions.find(s => s.id === sessionId)).toBeDefined()
  })
})

describe('Phase 2E — Gym previous performance is member-scoped (Part 13/21-16)', () => {
  it('returns only THIS Gym member\'s previous performance, never another member\'s, even for the same gym', async () => {
    const db = seedGymDb()
    const supabase = makeFakeSupabase(db, fakeOpts())

    // gym-profile-1 (user-1) logs and completes a bench session.
    const first = await startWorkout(supabase as any, 'user-1', 'gym', 'Monday')
    if (!first.ok) throw new Error('setup failed')
    const bench1 = first.data.bundle.exercises.find(e => e.exercise_id === 'barbell_bench_press')!
    await logSet(supabase as any, 'user-1', 'gym', { sessionExerciseId: bench1.id, setNumber: 1, actualLoad: 60, actualReps: 8 })
    await completeWorkout(supabase as any, 'user-1', 'gym', first.data.bundle.session.id)

    // gym-profile-2 (user-2), same gym_id, asks for their own previous
    // performance on the same exercise — must come back empty, never
    // gym-profile-1's 60kg set (Part 13: "never same gym + same exercise
    // without member ownership").
    const result = await getPreviousPerformance(supabase as any, 'user-2', 'gym', ['barbell_bench_press'])
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.barbell_bench_press ?? []).toEqual([])
  })

  it('a dual-context member\'s Gym previous performance never includes their Individual history, or vice versa', async () => {
    const db = seedGymDb()
    const supabase = makeFakeSupabase(db, fakeOpts())

    const individualStart = await startWorkout(supabase as any, 'user-1', 'individual', 'Monday')
    if (!individualStart.ok) throw new Error('setup failed')
    const individualBench = individualStart.data.bundle.exercises.find(e => e.exercise_id === 'barbell_bench_press')!
    await logSet(supabase as any, 'user-1', 'individual', { sessionExerciseId: individualBench.id, setNumber: 1, actualLoad: 100, actualReps: 5 })
    await completeWorkout(supabase as any, 'user-1', 'individual', individualStart.data.bundle.session.id)

    const gymPrevious = await getPreviousPerformance(supabase as any, 'user-1', 'gym', ['barbell_bench_press'])
    expect(gymPrevious.ok).toBe(true)
    if (!gymPrevious.ok) return
    expect(gymPrevious.data.barbell_bench_press ?? []).toEqual([]) // NOT the Individual 100kg set
  })
})

describe('Phase 2E — Gym RLS-equivalent ownership checks (Part 16/21 items 17-18)', () => {
  let db: FakeDB
  let supabase: ReturnType<typeof makeFakeSupabase>
  let sessionId: string

  beforeEach(async () => {
    db = seedGymDb()
    supabase = makeFakeSupabase(db, fakeOpts())
    const started = await startWorkout(supabase as any, 'user-1', 'gym', 'Monday')
    if (!started.ok) throw new Error('setup failed')
    sessionId = started.data.bundle.session.id
  })

  it('another Gym member cannot complete or abandon a session that is not theirs (Part 21-17)', async () => {
    const completeResult = await completeWorkout(supabase as any, 'user-2', 'gym', sessionId)
    expect(completeResult.ok).toBe(false)
    if (!completeResult.ok) expect(completeResult.code).toBe('SESSION_NOT_FOUND')

    const abandonResult = await abandonWorkout(supabase as any, 'user-2', 'gym', sessionId)
    expect(abandonResult.ok).toBe(false)
    if (!abandonResult.ok) expect(abandonResult.code).toBe('SESSION_NOT_FOUND')
  })

  it('the Gym owner of the SAME gym_id cannot access a member\'s workout session (Part 16/21-18 — critical)', async () => {
    const result = await getWorkoutSession(supabase as any, 'user-owner', 'gym', sessionId)
    expect(result.ok).toBe(false)
    if (result.ok) return
    // Fails at profile resolution itself — a gym_owner has no role='member'
    // row to resolve as, so this never even reaches a session-ownership
    // comparison. Same outcome (no access) either way, but this is the
    // authoritative reason: owner/trainer access is a separate, later,
    // not-yet-built feature (Part 16), not something that falls out of
    // shared gym_id by accident.
    expect(result.code).toBe('UNAUTHORIZED')
  })

  it('a trainer of the SAME gym_id cannot access a member\'s workout session', async () => {
    const result = await completeExercise(supabase as any, 'user-trainer', 'gym', 'not-relevant')
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.code).toBe('UNAUTHORIZED')
  })
})

describe('Phase 2E — Gym plan regeneration after start does not mutate the active session (Part 21-19)', () => {
  it('mutating the Gym member\'s current plan after starting never changes the already-active session\'s prescription', async () => {
    const db = seedGymDb()
    const supabase = makeFakeSupabase(db, fakeOpts())

    const started = await startWorkout(supabase as any, 'user-1', 'gym', 'Monday')
    expect(started.ok).toBe(true)
    if (!started.ok) return
    const originalBench = started.data.bundle.exercises.find(e => e.exercise_id === 'barbell_bench_press')!
    expect(originalBench.prescription.reps).toBe('8-10')

    // Simulate a Gym plan regeneration replacing the member's current plan
    // content in place — same plans row id, brand new content.
    db.plans[1].workout_plan = buildGymPlanJson({ exercises: [gx('barbell_bench_press', 'Barbell Bench Press', { reps: '3-5', sets: 5 })] })

    const active = await getActiveWorkout(supabase as any, 'user-1', 'gym')
    expect(active.ok).toBe(true)
    if (!active.ok || !active.data) return
    const stillOriginal = active.data.exercises.find(e => e.exercise_id === 'barbell_bench_press')!
    expect(stillOriginal.prescription.reps).toBe('8-10') // NOT '3-5'
    expect(active.data.exercises.map(e => e.exercise_id)).toEqual(['barbell_bench_press', 'pushup', 'plank', 'farmer_carry'])
  })
})

describe('getExercisePerformanceHistory — Phase 2F Part 8', () => {
  it('returns the last N sessions containing the exercise, most recent first', async () => {
    const db = seedDb()
    const supabase = makeFakeSupabase(db, fakeOpts())

    const first = await startWorkout(supabase as any, 'user-1', 'individual', 'Monday')
    if (!first.ok) throw new Error('setup failed')
    db.workout_sessions.find((s: any) => s.id === first.data.bundle.session.id)!.started_at = '2026-01-01T00:00:00Z'
    const firstBench = first.data.bundle.exercises.find(e => e.exercise_id === 'barbell_bench_press')!
    await logSet(supabase as any, 'user-1', 'individual', { sessionExerciseId: firstBench.id, setNumber: 1, actualLoad: 60, actualReps: 8 })
    await completeWorkout(supabase as any, 'user-1', 'individual', first.data.bundle.session.id)

    const second = await startWorkout(supabase as any, 'user-1', 'individual', 'Monday')
    if (!second.ok) throw new Error('setup failed')
    db.workout_sessions.find((s: any) => s.id === second.data.bundle.session.id)!.started_at = '2026-01-08T00:00:00Z'
    const secondBench = second.data.bundle.exercises.find(e => e.exercise_id === 'barbell_bench_press')!
    await logSet(supabase as any, 'user-1', 'individual', { sessionExerciseId: secondBench.id, setNumber: 1, actualLoad: 65, actualReps: 6 })
    await completeWorkout(supabase as any, 'user-1', 'individual', second.data.bundle.session.id)

    const result = await getExercisePerformanceHistory(supabase as any, 'user-1', 'individual', 'barbell_bench_press', 10)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data).toHaveLength(2)
    expect(result.data[0].startedAt).toBe('2026-01-08T00:00:00Z')
    expect(result.data[0].sets[0].actual_load).toBe(65)
    expect(result.data[1].startedAt).toBe('2026-01-01T00:00:00Z')
    expect(result.data[0].exerciseName).toBe('Barbell Bench Press')
    expect(result.data[0].tracking_modality).toBe('load_reps')
  })

  it('includes an abandoned session — logged sets remain real history even if the workout was not finished', async () => {
    const db = seedDb()
    const supabase = makeFakeSupabase(db, fakeOpts())
    const started = await startWorkout(supabase as any, 'user-1', 'individual', 'Monday')
    if (!started.ok) throw new Error('setup failed')
    const bench = started.data.bundle.exercises.find(e => e.exercise_id === 'barbell_bench_press')!
    await logSet(supabase as any, 'user-1', 'individual', { sessionExerciseId: bench.id, setNumber: 1, actualLoad: 60, actualReps: 8 })
    await abandonWorkout(supabase as any, 'user-1', 'individual', started.data.bundle.session.id)

    const result = await getExercisePerformanceHistory(supabase as any, 'user-1', 'individual', 'barbell_bench_press', 10)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data).toHaveLength(1)
    expect(result.data[0].status).toBe('abandoned')
    expect(result.data[0].sets[0].actual_load).toBe(60)
  })

  it('never leaks another member\'s exercise history', async () => {
    const db = seedDb()
    const supabase = makeFakeSupabase(db, fakeOpts())
    const started = await startWorkout(supabase as any, 'user-1', 'individual', 'Monday')
    if (!started.ok) throw new Error('setup failed')
    const bench = started.data.bundle.exercises.find(e => e.exercise_id === 'barbell_bench_press')!
    await logSet(supabase as any, 'user-1', 'individual', { sessionExerciseId: bench.id, setNumber: 1, actualLoad: 60, actualReps: 8 })
    await completeWorkout(supabase as any, 'user-1', 'individual', started.data.bundle.session.id)

    const result = await getExercisePerformanceHistory(supabase as any, 'user-2', 'individual', 'barbell_bench_press', 10)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data).toEqual([])
  })

  it('a dual-context identity\'s Individual history never bleeds into a Gym-context query for the same auth user', async () => {
    const db = seedGymDb()
    const supabase = makeFakeSupabase(db, fakeOpts())
    const started = await startWorkout(supabase as any, 'user-1', 'individual', 'Monday')
    if (!started.ok) throw new Error('setup failed')
    const bench = started.data.bundle.exercises.find(e => e.exercise_id === 'barbell_bench_press')!
    await logSet(supabase as any, 'user-1', 'individual', { sessionExerciseId: bench.id, setNumber: 1, actualLoad: 60, actualReps: 8 })
    await completeWorkout(supabase as any, 'user-1', 'individual', started.data.bundle.session.id)

    const gymResult = await getExercisePerformanceHistory(supabase as any, 'user-1', 'gym', 'barbell_bench_press', 10)
    expect(gymResult.ok).toBe(true)
    if (!gymResult.ok) return
    expect(gymResult.data).toEqual([])
  })
})

describe('getTrainingSummary — Phase 2F Part 9, service-layer wiring', () => {
  it('reflects a completed workout\'s logged sets in the modality metrics', async () => {
    const db = seedDb()
    const supabase = makeFakeSupabase(db, fakeOpts())
    const started = await startWorkout(supabase as any, 'user-1', 'individual', 'Monday')
    if (!started.ok) throw new Error('setup failed')
    // The fake DB has no `default now()` — started_at must be set explicitly
    // so it falls inside getTrainingSummary's 30-day window (same idiom as
    // the getPreviousPerformance tests above).
    db.workout_sessions.find((s: any) => s.id === started.data.bundle.session.id)!.started_at = new Date().toISOString()
    const bench = started.data.bundle.exercises.find(e => e.exercise_id === 'barbell_bench_press')!
    await logSet(supabase as any, 'user-1', 'individual', { sessionExerciseId: bench.id, setNumber: 1, actualLoad: 80, actualReps: 8 })
    await completeExercise(supabase as any, 'user-1', 'individual', bench.id)
    await completeWorkout(supabase as any, 'user-1', 'individual', started.data.bundle.session.id)

    const result = await getTrainingSummary(supabase as any, 'user-1', 'individual', 30)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.completedWorkouts).toBe(1)
    expect(result.data.totalSetsLogged).toBe(1)
    expect(result.data.modalityMetrics['barbell_bench_press']).toMatchObject({ modality: 'load_reps', bestLoad: 80, bestReps: 8 })
  })

  it('a member with no history gets a safe zeroed summary, never an error', async () => {
    const db = seedDb()
    const supabase = makeFakeSupabase(db, fakeOpts())
    const result = await getTrainingSummary(supabase as any, 'user-1', 'individual', 30)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.completedWorkouts).toBe(0)
    expect(result.data.mostRecentWorkout).toBeNull()
  })
})

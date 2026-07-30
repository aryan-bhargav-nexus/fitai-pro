import { describe, it, expect } from 'vitest'
import { generateWorkoutSessions, type GymPlanDay } from '@/lib/demo/generator/workoutGenerator'
import { generateMemberSpec, type PopulationConfig } from '@/lib/demo/generator/populationModel'
import { generateAttendanceDays } from '@/lib/demo/generator/attendanceGenerator'
import { memberRng } from '@/lib/demo/generator/rng'
import { getExerciseById } from '@/lib/individual/exerciseLibrary'

const config: PopulationConfig = { historyDays: 90, emailDomain: 'demo-gen.vytal.test' }
const HISTORY_DAYS = 90

const PLAN_DAYS: GymPlanDay[] = [
  {
    day: 'Monday',
    exercises: [
      { exercise_id: 'back_squat', name: 'Barbell Back Squat', sets: 4, reps: '5', rest_seconds: 120, cue: 'Brace', muscle_group: 'Quads' },
      { exercise_id: 'bw_squat', name: 'Bodyweight Squat', sets: 3, reps: '15', rest_seconds: 60, cue: 'Full depth', muscle_group: 'Quads' },
      { exercise_id: 'plank', name: 'Plank', sets: 3, reps: '45 sec', rest_seconds: 45, cue: 'Brace core', muscle_group: 'Core' },
      { exercise_id: 'farmer_carry', name: "Farmer's Carry", sets: 3, reps: '30 sec', rest_seconds: 60, cue: 'Stand tall', muscle_group: 'Grip' },
    ],
  },
]

describe('demo generator workout sessions', () => {
  it('never generates more sessions than attended days', () => {
    const spec = generateMemberSpec('wk-seed', 0, { ...config, forceCategory: 'elite' })
    const attendance = generateAttendanceDays(spec, HISTORY_DAYS, memberRng('wk-seed', 0))
    const sessions = generateWorkoutSessions(spec, PLAN_DAYS, attendance, memberRng('wk-seed', 1))
    expect(sessions.length).toBeLessThanOrEqual(attendance.length)
  })

  it('resolves tracking_modality for every exercise from the real catalog, never invents one', () => {
    const spec = generateMemberSpec('wk-seed', 2, { ...config, forceCategory: 'consistent' })
    const attendance = generateAttendanceDays(spec, HISTORY_DAYS, memberRng('wk-seed', 2))
    const sessions = generateWorkoutSessions(spec, PLAN_DAYS, attendance, memberRng('wk-seed', 3))
    for (const session of sessions) {
      for (const ex of session.exercises) {
        const catalogEntry = getExerciseById(ex.exercise_id)
        expect(catalogEntry).toBeDefined()
        expect(ex.tracking_modality).toBe(catalogEntry!.tracking_modality)
      }
    }
  })

  it('populates the correct set fields for each tracking modality', () => {
    const spec = generateMemberSpec('wk-seed', 4, { ...config, forceCategory: 'elite' })
    const attendance = generateAttendanceDays(spec, HISTORY_DAYS, memberRng('wk-seed', 4))
    const sessions = generateWorkoutSessions(spec, PLAN_DAYS, attendance, memberRng('wk-seed', 5))
    const completedSession = sessions.find(s => s.status === 'completed')
    expect(completedSession).toBeDefined()
    for (const ex of completedSession!.exercises) {
      if (ex.sets.length === 0) continue
      const set = ex.sets[0]
      switch (ex.tracking_modality) {
        case 'load_reps':
          expect(set.actual_load).not.toBeNull(); expect(set.actual_reps).not.toBeNull(); expect(set.actual_duration_seconds).toBeNull()
          break
        case 'reps_only':
          expect(set.actual_load).toBeNull(); expect(set.actual_reps).not.toBeNull(); expect(set.actual_duration_seconds).toBeNull()
          break
        case 'duration':
          expect(set.actual_load).toBeNull(); expect(set.actual_reps).toBeNull(); expect(set.actual_duration_seconds).not.toBeNull()
          break
        case 'load_duration':
          expect(set.actual_load).not.toBeNull(); expect(set.actual_reps).toBeNull(); expect(set.actual_duration_seconds).not.toBeNull()
          break
      }
    }
  })

  it('elite members progressively overload load_reps exercises across chronological sessions', () => {
    const spec = generateMemberSpec('wk-seed', 6, { ...config, forceCategory: 'elite' })
    const attendance = generateAttendanceDays(spec, HISTORY_DAYS, memberRng('wk-seed', 6))
    const sessions = generateWorkoutSessions(spec, PLAN_DAYS, attendance, memberRng('wk-seed', 7))
    const squatLoads = sessions
      .map(s => s.exercises.find(e => e.exercise_id === 'back_squat'))
      .filter((e): e is NonNullable<typeof e> => !!e && e.sets.length > 0)
      .map(e => e.sets[0].actual_load as number)
    expect(squatLoads.length).toBeGreaterThan(2)
    // Oldest session is last in chronological iteration order used internally,
    // but `sessions` here is returned in the order attendance days were
    // iterated (oldest -> newest, see generateWorkoutSessions) — first
    // logged load should be lower than the last.
    expect(squatLoads[squatLoads.length - 1]).toBeGreaterThan(squatLoads[0])
  })

  it('an abandoned session never has every exercise marked completed', () => {
    const spec = generateMemberSpec('wk-seed', 8, { ...config, forceCategory: 'declining' })
    const attendance = generateAttendanceDays(spec, HISTORY_DAYS, memberRng('wk-seed', 8))
    const sessions = generateWorkoutSessions(spec, PLAN_DAYS, attendance, memberRng('wk-seed', 9))
    const abandoned = sessions.filter(s => s.status === 'abandoned')
    for (const session of abandoned) {
      expect(session.exercises.some(e => e.status === 'skipped')).toBe(true)
    }
  })

  it('returns nothing when there is no plan or no attendance', () => {
    const spec = generateMemberSpec('wk-seed', 10, { ...config, forceCategory: 'consistent' })
    expect(generateWorkoutSessions(spec, [], [1, 2, 3], memberRng('wk-seed', 10))).toEqual([])
    expect(generateWorkoutSessions(spec, PLAN_DAYS, [], memberRng('wk-seed', 10))).toEqual([])
  })
})

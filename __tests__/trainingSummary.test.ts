import { describe, it, expect } from 'vitest'
import { calculateTrainingSummary, type TrainingSummarySessionInput, type TrainingSummaryExerciseInput, type TrainingSummarySetInput } from '@/lib/services/trainingSummary'

const DAY = 24 * 60 * 60 * 1000

function isoDaysAgo(days: number): string {
  return new Date(Date.now() - days * DAY).toISOString()
}

function session(id: string, daysAgo: number, status: 'completed' | 'abandoned'): TrainingSummarySessionInput {
  return { id, started_at: isoDaysAgo(daysAgo), status }
}

function exercise(
  id: string, sessionId: string, exerciseId: string | null, name: string,
  modality: TrainingSummaryExerciseInput['tracking_modality'], status: TrainingSummaryExerciseInput['status'] = 'completed',
): TrainingSummaryExerciseInput {
  return { id, session_id: sessionId, exercise_id: exerciseId, exercise_name: name, tracking_modality: modality, status }
}

function set(sessionExerciseId: string, overrides: Partial<TrainingSummarySetInput> = {}): TrainingSummarySetInput {
  return { session_exercise_id: sessionExerciseId, actual_load: null, actual_reps: null, actual_duration_seconds: null, ...overrides }
}

describe('calculateTrainingSummary — Part 9, deterministic adherence stats', () => {
  it('computes completion rate over the window', () => {
    const sessions = [session('s1', 1, 'completed'), session('s2', 3, 'completed'), session('s3', 5, 'abandoned')]
    const summary = calculateTrainingSummary(sessions, [], [], 30)
    expect(summary.completedWorkouts).toBe(2)
    expect(summary.abandonedWorkouts).toBe(1)
    expect(summary.completionRate).toBeCloseTo(2 / 3)
  })

  it('returns a 0 completion rate (not NaN) when there is no history in the window', () => {
    const summary = calculateTrainingSummary([], [], [], 30)
    expect(summary.completionRate).toBe(0)
    expect(summary.completedWorkouts).toBe(0)
    expect(summary.mostRecentWorkout).toBeNull()
  })

  it('excludes sessions outside the window from adherence, but still reports mostRecentWorkout from the full fetched list', () => {
    const sessions = [session('old', 45, 'completed')]
    const summary = calculateTrainingSummary(sessions, [], [], 30)
    expect(summary.completedWorkouts).toBe(0)
    expect(summary.mostRecentWorkout).toEqual({ sessionId: 'old', startedAt: sessions[0].started_at, status: 'completed' })
  })

  it('computes workout frequency per week', () => {
    // 3 workouts inside a 7-day window -> 3/(7/7) = 3/week
    const sessions = [session('s1', 1, 'completed'), session('s2', 3, 'completed'), session('s3', 6, 'completed')]
    const summary = calculateTrainingSummary(sessions, [], [], 7)
    expect(summary.workoutFrequencyPerWeek).toBeCloseTo(3)
  })

  it('counts total sets logged and distinct exercises performed within the window', () => {
    const sessions = [session('s1', 1, 'completed')]
    const exercises = [exercise('e1', 's1', 'barbell_bench_press', 'Barbell Bench Press', 'load_reps')]
    const sets = [set('e1', { actual_load: 60, actual_reps: 8 }), set('e1', { actual_load: 60, actual_reps: 8 })]
    const summary = calculateTrainingSummary(sessions, exercises, sets, 30)
    expect(summary.totalSetsLogged).toBe(2)
    expect(summary.exercisesPerformed).toBe(1)
  })

  it('does not count a skipped exercise toward exercisesPerformed', () => {
    const sessions = [session('s1', 1, 'completed')]
    const exercises = [exercise('e1', 's1', 'plank', 'Plank', 'duration', 'skipped')]
    const summary = calculateTrainingSummary(sessions, exercises, [], 30)
    expect(summary.exercisesPerformed).toBe(0)
  })

  describe('modality-aware metrics — Part 10, only what is meaningful per modality', () => {
    it('load_reps: total volume + best load + best reps', () => {
      const sessions = [session('s1', 1, 'completed')]
      const exercises = [exercise('e1', 's1', 'barbell_bench_press', 'Barbell Bench Press', 'load_reps')]
      const sets = [set('e1', { actual_load: 80, actual_reps: 8 }), set('e1', { actual_load: 82.5, actual_reps: 6 })]
      const summary = calculateTrainingSummary(sessions, exercises, sets, 30)
      const metric = summary.modalityMetrics['barbell_bench_press']
      expect(metric).toMatchObject({ modality: 'load_reps', bestLoad: 82.5, bestReps: 8, totalVolumeKg: 80 * 8 + 82.5 * 6 })
    })

    it('reps_only: best reps + total reps, no load fields', () => {
      const sessions = [session('s1', 1, 'completed')]
      const exercises = [exercise('e1', 's1', 'pushup', 'Push-Up', 'reps_only')]
      const sets = [set('e1', { actual_reps: 16 }), set('e1', { actual_reps: 14 })]
      const summary = calculateTrainingSummary(sessions, exercises, sets, 30)
      expect(summary.modalityMetrics['pushup']).toEqual({ modality: 'reps_only', exerciseName: 'Push-Up', bestReps: 16, totalReps: 30 })
    })

    it('duration: best duration only', () => {
      const sessions = [session('s1', 1, 'completed')]
      const exercises = [exercise('e1', 's1', 'plank', 'Plank', 'duration')]
      const sets = [set('e1', { actual_duration_seconds: 45 }), set('e1', { actual_duration_seconds: 60 })]
      const summary = calculateTrainingSummary(sessions, exercises, sets, 30)
      expect(summary.modalityMetrics['plank']).toEqual({ modality: 'duration', exerciseName: 'Plank', bestDurationSeconds: 60 })
    })

    it('load_duration: best load and best duration reported separately, never a combined kg×sec volume', () => {
      const sessions = [session('s1', 1, 'completed')]
      const exercises = [exercise('e1', 's1', 'farmer_carry', "Farmer's Carry", 'load_duration')]
      const sets = [set('e1', { actual_load: 24, actual_duration_seconds: 30 }), set('e1', { actual_load: 26, actual_duration_seconds: 25 })]
      const summary = calculateTrainingSummary(sessions, exercises, sets, 30)
      const metric = summary.modalityMetrics['farmer_carry']
      expect(metric).toEqual({ modality: 'load_duration', exerciseName: "Farmer's Carry", bestLoad: 26, bestDurationSeconds: 30 })
      expect(metric).not.toHaveProperty('totalVolumeKg')
    })
  })
})

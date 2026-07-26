import type { TrackingModality } from '@/lib/individual/exerciseLibrary'

// Phase 2F Part 9/10 — pure, deterministic training-statistics calculator.
// No I/O, no LLM: every number here is derived directly from logged rows,
// never estimated or invented. Callers (lib/services/workout.ts's
// getTrainingSummary) fetch the bounded raw rows; this file only does the
// math, which keeps it trivially unit-testable without a database.

export interface TrainingSummarySessionInput {
  id: string
  started_at: string
  status: 'completed' | 'abandoned'
}

export interface TrainingSummaryExerciseInput {
  id: string
  session_id: string
  exercise_id: string | null
  exercise_name: string
  tracking_modality: TrackingModality
  status: 'pending' | 'completed' | 'skipped'
}

export interface TrainingSummarySetInput {
  session_exercise_id: string
  actual_load: number | null
  actual_reps: number | null
  actual_duration_seconds: number | null
}

// Part 10 — deliberately one shape per modality, never a universal
// "performance score." A load_duration exercise (e.g. Farmer Carry) never
// gets a combined kg×sec "volume" — that number wouldn't mean anything.
export type ModalityMetric =
  | { modality: 'load_reps'; exerciseName: string; totalVolumeKg: number; bestLoad: number | null; bestReps: number | null }
  | { modality: 'reps_only'; exerciseName: string; bestReps: number | null; totalReps: number }
  | { modality: 'duration'; exerciseName: string; bestDurationSeconds: number | null }
  | { modality: 'load_duration'; exerciseName: string; bestLoad: number | null; bestDurationSeconds: number | null }

export interface TrainingSummary {
  windowDays: number
  completedWorkouts: number
  abandonedWorkouts: number
  completionRate: number
  totalSetsLogged: number
  exercisesPerformed: number
  mostRecentWorkout: { sessionId: string; startedAt: string; status: 'completed' | 'abandoned' } | null
  workoutFrequencyPerWeek: number
  modalityMetrics: Record<string, ModalityMetric>
}

export function calculateTrainingSummary(
  sessions: TrainingSummarySessionInput[],
  exercises: TrainingSummaryExerciseInput[],
  sets: TrainingSummarySetInput[],
  windowDays: number,
): TrainingSummary {
  const mostRecentWorkout = sessions.reduce<TrainingSummarySessionInput | null>(
    (latest, s) => (!latest || s.started_at > latest.started_at ? s : latest),
    null,
  )

  const windowStartIso = new Date(Date.now() - windowDays * 24 * 60 * 60 * 1000).toISOString()
  const windowedSessions = sessions.filter(s => s.started_at >= windowStartIso)
  const windowedSessionIds = new Set(windowedSessions.map(s => s.id))

  const completedWorkouts = windowedSessions.filter(s => s.status === 'completed').length
  const abandonedWorkouts = windowedSessions.filter(s => s.status === 'abandoned').length
  const totalWindowedWorkouts = completedWorkouts + abandonedWorkouts
  const completionRate = totalWindowedWorkouts > 0 ? completedWorkouts / totalWindowedWorkouts : 0
  const workoutFrequencyPerWeek = totalWindowedWorkouts > 0 ? totalWindowedWorkouts / (windowDays / 7) : 0

  const windowedExercises = exercises.filter(e => windowedSessionIds.has(e.session_id))
  const exerciseById = new Map(windowedExercises.map(e => [e.id, e]))

  const exercisesPerformed = new Set(
    windowedExercises.filter(e => e.status === 'completed' && e.exercise_id).map(e => e.exercise_id as string),
  ).size

  const windowedSets = sets.filter(s => exerciseById.has(s.session_exercise_id))
  const totalSetsLogged = windowedSets.length

  const setsByExerciseId = new Map<string, TrainingSummarySetInput[]>()
  for (const set of windowedSets) {
    const parent = exerciseById.get(set.session_exercise_id)
    if (!parent?.exercise_id) continue
    const list = setsByExerciseId.get(parent.exercise_id) ?? []
    list.push(set)
    setsByExerciseId.set(parent.exercise_id, list)
  }

  const modalityByExerciseId = new Map<string, { modality: TrackingModality; name: string }>()
  for (const e of windowedExercises) {
    if (e.exercise_id && !modalityByExerciseId.has(e.exercise_id)) {
      modalityByExerciseId.set(e.exercise_id, { modality: e.tracking_modality, name: e.exercise_name })
    }
  }

  const modalityMetrics: Record<string, ModalityMetric> = {}
  setsByExerciseId.forEach((exerciseSets, exerciseId) => {
    const info = modalityByExerciseId.get(exerciseId)
    if (!info) return
    modalityMetrics[exerciseId] = calculateModalityMetric(info.modality, info.name, exerciseSets)
  })

  return {
    windowDays,
    completedWorkouts,
    abandonedWorkouts,
    completionRate,
    totalSetsLogged,
    exercisesPerformed,
    mostRecentWorkout: mostRecentWorkout
      ? { sessionId: mostRecentWorkout.id, startedAt: mostRecentWorkout.started_at, status: mostRecentWorkout.status }
      : null,
    workoutFrequencyPerWeek,
    modalityMetrics,
  }
}

function calculateModalityMetric(
  modality: TrackingModality,
  exerciseName: string,
  sets: TrainingSummarySetInput[],
): ModalityMetric {
  switch (modality) {
    case 'load_reps': {
      let totalVolumeKg = 0
      let bestLoad: number | null = null
      let bestReps: number | null = null
      for (const s of sets) {
        if (s.actual_load != null && s.actual_reps != null) totalVolumeKg += s.actual_load * s.actual_reps
        if (s.actual_load != null) bestLoad = bestLoad == null ? s.actual_load : Math.max(bestLoad, s.actual_load)
        if (s.actual_reps != null) bestReps = bestReps == null ? s.actual_reps : Math.max(bestReps, s.actual_reps)
      }
      return { modality, exerciseName, totalVolumeKg, bestLoad, bestReps }
    }
    case 'reps_only': {
      let bestReps: number | null = null
      let totalReps = 0
      for (const s of sets) {
        if (s.actual_reps != null) {
          bestReps = bestReps == null ? s.actual_reps : Math.max(bestReps, s.actual_reps)
          totalReps += s.actual_reps
        }
      }
      return { modality, exerciseName, bestReps, totalReps }
    }
    case 'duration': {
      let bestDurationSeconds: number | null = null
      for (const s of sets) {
        if (s.actual_duration_seconds != null) {
          bestDurationSeconds = bestDurationSeconds == null ? s.actual_duration_seconds : Math.max(bestDurationSeconds, s.actual_duration_seconds)
        }
      }
      return { modality, exerciseName, bestDurationSeconds }
    }
    case 'load_duration': {
      // Deliberately two independent bests, never a combined kg×sec figure
      // (Part 10) — a heavier-but-shorter carry and a lighter-but-longer one
      // aren't comparable on a single axis.
      let bestLoad: number | null = null
      let bestDurationSeconds: number | null = null
      for (const s of sets) {
        if (s.actual_load != null) bestLoad = bestLoad == null ? s.actual_load : Math.max(bestLoad, s.actual_load)
        if (s.actual_duration_seconds != null) {
          bestDurationSeconds = bestDurationSeconds == null ? s.actual_duration_seconds : Math.max(bestDurationSeconds, s.actual_duration_seconds)
        }
      }
      return { modality, exerciseName, bestLoad, bestDurationSeconds }
    }
  }
}

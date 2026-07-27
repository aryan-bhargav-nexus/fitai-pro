import type { WorkoutSetRow, ExercisePrescriptionSnapshot } from '@/lib/services/workout'
import type { TrainingMemoryCurrentWorkout, TrainingMemoryExerciseHistory } from '@/lib/services/trainingMemory'
import { getExerciseById, type TrackingModality } from '@/lib/individual/exerciseLibrary'

// Phase 3C Part 5/6/7/8/9 — deterministic workout intelligence. Pure
// functions only, no I/O, no LLM: every fact here is computed directly from
// already-logged rows (WorkoutSetRow — Phase 2F). Mirrors
// lib/services/trainingSummary.ts's established rule: never combine
// incompatible modalities (load_reps/reps_only/duration/load_duration) onto
// one axis, and never invent a number the logs don't actually contain.

export type ExerciseComparisonStatus = 'insufficient_data' | 'matching_previous' | 'ahead_of_previous' | 'behind_previous'
export type TrendCategory = 'improving' | 'stable' | 'declining' | 'insufficient_data'

export interface LoadRepsSet { load: number | null; reps: number | null }
export interface RepsOnlySet { reps: number | null }
export interface DurationSet { durationSeconds: number | null }
export interface LoadDurationSet { load: number | null; durationSeconds: number | null }

// Part 6 — one shape per modality, mirroring trainingSummary.ts's
// ModalityMetric pattern. `status` is always a category, never a fabricated
// percentage (Part 7).
export type PerformanceComparison =
  | {
      modality: 'load_reps'
      currentSets: LoadRepsSet[]
      previousSets: LoadRepsSet[]
      /** true only when every compared set's load matches exactly; null when
       *  load is missing on either side and can't be determined. */
      sameLoad: boolean | null
      currentRepsSoFar: number
      previousRepsAtSameSetCount: number
      status: ExerciseComparisonStatus
    }
  | {
      modality: 'reps_only'
      currentSets: RepsOnlySet[]
      previousSets: RepsOnlySet[]
      currentRepsSoFar: number
      previousRepsAtSameSetCount: number
      status: ExerciseComparisonStatus
    }
  | {
      modality: 'duration'
      currentSets: DurationSet[]
      previousSets: DurationSet[]
      currentDurationSoFarSeconds: number
      previousDurationAtSameSetCountSeconds: number
      status: ExerciseComparisonStatus
    }
  | {
      modality: 'load_duration'
      currentSets: LoadDurationSet[]
      previousSets: LoadDurationSet[]
      // Part 6 — "keep load and duration dimensions explicit": never merged
      // into one status. A heavier-but-shorter carry and a lighter-but-longer
      // one are not comparable on a single axis.
      loadStatus: ExerciseComparisonStatus
      durationStatus: ExerciseComparisonStatus
    }

function sumOrZero(values: (number | null)[]): number {
  return values.reduce<number>((acc, v) => acc + (v ?? 0), 0)
}

function compareNumericTotals(current: number, previous: number, hasCurrent: boolean, hasPrevious: boolean): ExerciseComparisonStatus {
  if (!hasCurrent || !hasPrevious) return 'insufficient_data'
  if (current === previous) return 'matching_previous'
  return current > previous ? 'ahead_of_previous' : 'behind_previous'
}

export function compareExercisePerformance(
  modality: TrackingModality,
  currentSets: WorkoutSetRow[],
  previousSets: WorkoutSetRow[],
): PerformanceComparison {
  // Previous performance is always the most recent COMPLETED prior session's
  // logged sets (lib/services/trainingMemory.ts) — only the current session's
  // set count is used to bound how many previous sets are "the same point in
  // the session," so an in-progress session is never compared against a
  // previous session it hasn't caught up to yet.
  const n = currentSets.length
  const previousAtSameCount = previousSets.slice(0, n)

  switch (modality) {
    case 'load_reps': {
      const current = currentSets.map(s => ({ load: s.actual_load, reps: s.actual_reps }))
      const previous = previousSets.map(s => ({ load: s.actual_load, reps: s.actual_reps }))
      const previousAtCount = previousAtSameCount.map(s => ({ load: s.actual_load, reps: s.actual_reps }))

      let sameLoad: boolean | null = null
      if (n > 0 && previousAtCount.length === n) {
        const allLoadsKnown = current.every(s => s.load != null) && previousAtCount.every(s => s.load != null)
        sameLoad = allLoadsKnown ? current.every((s, i) => s.load === previousAtCount[i].load) : null
      }

      const currentRepsSoFar = sumOrZero(current.map(s => s.reps))
      const previousRepsAtSameSetCount = sumOrZero(previousAtCount.map(s => s.reps))
      const hasCurrent = n > 0 && current.some(s => s.reps != null)
      const hasPrevious = previousAtCount.length > 0 && previousAtCount.some(s => s.reps != null)

      let status: ExerciseComparisonStatus
      if (!hasCurrent || !hasPrevious || sameLoad === null) {
        status = 'insufficient_data'
      } else if (sameLoad) {
        status = compareNumericTotals(currentRepsSoFar, previousRepsAtSameSetCount, true, true)
      } else {
        // Loads differ — load is the coarser, more meaningful axis a lifter
        // cares about, so classify on load rather than reps in this branch.
        const currentLoad = current[0]?.load ?? null
        const previousLoad = previousAtCount[0]?.load ?? null
        status = currentLoad == null || previousLoad == null
          ? 'insufficient_data'
          : currentLoad === previousLoad ? 'matching_previous' : currentLoad > previousLoad ? 'ahead_of_previous' : 'behind_previous'
      }

      return { modality, currentSets: current, previousSets: previous, sameLoad, currentRepsSoFar, previousRepsAtSameSetCount, status }
    }
    case 'reps_only': {
      const current = currentSets.map(s => ({ reps: s.actual_reps }))
      const previous = previousSets.map(s => ({ reps: s.actual_reps }))
      const previousAtCount = previousAtSameCount.map(s => ({ reps: s.actual_reps }))
      const currentRepsSoFar = sumOrZero(current.map(s => s.reps))
      const previousRepsAtSameSetCount = sumOrZero(previousAtCount.map(s => s.reps))
      const hasCurrent = n > 0 && current.some(s => s.reps != null)
      const hasPrevious = previousAtCount.length > 0 && previousAtCount.some(s => s.reps != null)
      return {
        modality, currentSets: current, previousSets: previous, currentRepsSoFar, previousRepsAtSameSetCount,
        status: compareNumericTotals(currentRepsSoFar, previousRepsAtSameSetCount, hasCurrent, hasPrevious),
      }
    }
    case 'duration': {
      const current = currentSets.map(s => ({ durationSeconds: s.actual_duration_seconds }))
      const previous = previousSets.map(s => ({ durationSeconds: s.actual_duration_seconds }))
      const previousAtCount = previousAtSameCount.map(s => ({ durationSeconds: s.actual_duration_seconds }))
      const currentDurationSoFarSeconds = sumOrZero(current.map(s => s.durationSeconds))
      const previousDurationAtSameSetCountSeconds = sumOrZero(previousAtCount.map(s => s.durationSeconds))
      const hasCurrent = n > 0 && current.some(s => s.durationSeconds != null)
      const hasPrevious = previousAtCount.length > 0 && previousAtCount.some(s => s.durationSeconds != null)
      return {
        modality, currentSets: current, previousSets: previous, currentDurationSoFarSeconds, previousDurationAtSameSetCountSeconds,
        status: compareNumericTotals(currentDurationSoFarSeconds, previousDurationAtSameSetCountSeconds, hasCurrent, hasPrevious),
      }
    }
    case 'load_duration': {
      const current = currentSets.map(s => ({ load: s.actual_load, durationSeconds: s.actual_duration_seconds }))
      const previous = previousSets.map(s => ({ load: s.actual_load, durationSeconds: s.actual_duration_seconds }))
      const previousAtCount = previousAtSameCount.map(s => ({ load: s.actual_load, durationSeconds: s.actual_duration_seconds }))

      const currentBestLoad = current.reduce<number | null>((best, s) => s.load == null ? best : best == null ? s.load : Math.max(best, s.load), null)
      const previousBestLoad = previousAtCount.reduce<number | null>((best, s) => s.load == null ? best : best == null ? s.load : Math.max(best, s.load), null)
      const currentBestDuration = current.reduce<number | null>((best, s) => s.durationSeconds == null ? best : best == null ? s.durationSeconds : Math.max(best, s.durationSeconds), null)
      const previousBestDuration = previousAtCount.reduce<number | null>((best, s) => s.durationSeconds == null ? best : best == null ? s.durationSeconds : Math.max(best, s.durationSeconds), null)

      const loadStatus = compareNumericTotals(currentBestLoad ?? 0, previousBestLoad ?? 0, currentBestLoad != null, previousBestLoad != null)
      const durationStatus = compareNumericTotals(currentBestDuration ?? 0, previousBestDuration ?? 0, currentBestDuration != null, previousBestDuration != null)

      return { modality, currentSets: current, previousSets: previous, loadStatus, durationStatus }
    }
  }
}

// Part 7 — trend categories, never false precision. `sessions` is the
// already-bounded (max 3, most-recent-first) exercise history from
// lib/services/trainingMemory.ts.
export type ExerciseTrend =
  | { modality: 'load_reps' | 'reps_only' | 'duration'; trend: TrendCategory }
  | { modality: 'load_duration'; loadTrend: TrendCategory; durationTrend: TrendCategory }

function sessionMetric(modality: TrackingModality, sets: WorkoutSetRow[], axis: 'load' | 'reps' | 'duration'): number | null {
  if (axis === 'load') {
    const loads = sets.map(s => s.actual_load).filter((v): v is number => v != null)
    return loads.length ? Math.max(...loads) : null
  }
  if (axis === 'duration') {
    const durations = sets.map(s => s.actual_duration_seconds).filter((v): v is number => v != null)
    return durations.length ? Math.max(...durations) : null
  }
  // reps: total volume for load_reps (load x reps summed), total reps for reps_only
  if (modality === 'load_reps') {
    return sumOrZero(sets.map(s => (s.actual_load != null && s.actual_reps != null) ? s.actual_load * s.actual_reps : null)) || null
  }
  const reps = sets.map(s => s.actual_reps).filter((v): v is number => v != null)
  return reps.length ? sumOrZero(reps) : null
}

/** Compares the most-recent-first bounded session list on one numeric axis.
 *  Requires at least 2 sessions with usable data; with 3, requires a
 *  consistent direction across both consecutive deltas before calling it
 *  improving/declining — a mixed signal is reported as stable rather than
 *  overclaiming a trend from 3 data points. */
function classifyAxisTrend(sessions: { startedAt: string; sets: WorkoutSetRow[] }[], modality: TrackingModality, axis: 'load' | 'reps' | 'duration'): TrendCategory {
  const metrics = sessions
    .map(s => sessionMetric(modality, s.sets, axis))
    .filter((v): v is number => v != null)

  if (metrics.length < 2) return 'insufficient_data'
  if (metrics.length === 2) {
    if (metrics[0] === metrics[1]) return 'stable'
    return metrics[0] > metrics[1] ? 'improving' : 'declining'
  }
  const d1 = metrics[0] - metrics[1]
  const d2 = metrics[1] - metrics[2]
  if (d1 > 0 && d2 >= 0) return 'improving'
  if (d1 < 0 && d2 <= 0) return 'declining'
  if (d1 === 0 && d2 === 0) return 'stable'
  return 'stable'
}

export function classifyTrend(
  modality: TrackingModality,
  sessions: { startedAt: string; sets: WorkoutSetRow[] }[],
): ExerciseTrend {
  if (modality === 'load_duration') {
    return {
      modality,
      loadTrend: classifyAxisTrend(sessions, modality, 'load'),
      durationTrend: classifyAxisTrend(sessions, modality, 'duration'),
    }
  }
  const axis = modality === 'duration' ? 'duration' : 'reps'
  return { modality, trend: classifyAxisTrend(sessions, modality, axis) }
}

// Part 8/9 — the compact "how am I doing right now" + "how do I do this
// exercise" fact bundle for the currently active exercise. Catalog lookup
// (movement pattern/muscles/equipment) is a FACT from the shared exercise
// catalog, never invented — the LLM only reasons over it, never fills gaps.
export interface CurrentExerciseSummary {
  exerciseId: string
  exerciseName: string
  modality: TrackingModality | null
  prescription: ExercisePrescriptionSnapshot | null
  setsLoggedSoFar: number
  comparison: PerformanceComparison | null
  trend: ExerciseTrend | null
  movementPattern: string | null
  primaryMuscles: string[] | null
  equipment: string[] | null
}

export function summarizeCurrentExercise(
  currentWorkout: TrainingMemoryCurrentWorkout | null,
  exerciseHistory: Record<string, TrainingMemoryExerciseHistory>,
): CurrentExerciseSummary | null {
  if (!currentWorkout || !currentWorkout.exerciseId || !currentWorkout.exerciseName) return null

  const catalogEntry = getExerciseById(currentWorkout.exerciseId)
  const modality = currentWorkout.modality ?? catalogEntry?.tracking_modality ?? null

  const comparison = modality
    ? compareExercisePerformance(modality, currentWorkout.sets, currentWorkout.previousPerformance)
    : null

  const historyEntry = exerciseHistory[currentWorkout.exerciseId]
  const trend = modality && historyEntry ? classifyTrend(modality, historyEntry.sessions) : null

  return {
    exerciseId: currentWorkout.exerciseId,
    exerciseName: currentWorkout.exerciseName,
    modality,
    prescription: currentWorkout.prescription,
    setsLoggedSoFar: currentWorkout.setsLoggedSoFar,
    comparison,
    trend,
    movementPattern: catalogEntry?.movement_pattern ?? null,
    primaryMuscles: catalogEntry?.primary_muscles ?? null,
    equipment: catalogEntry?.equipment ?? null,
  }
}

/** Compact, bounded prompt-text rendering — never the raw comparison object. */
export function serializeCurrentExerciseSummary(summary: CurrentExerciseSummary): string {
  const lines: string[] = []
  lines.push(`Currently on: ${summary.exerciseName}${summary.prescription ? ` — prescribed ${summary.prescription.sets} sets × ${summary.prescription.reps}` : ''}.`)
  if (summary.movementPattern || summary.primaryMuscles?.length) {
    lines.push(`Movement pattern: ${summary.movementPattern ?? 'unknown'}${summary.primaryMuscles?.length ? `; primary muscles: ${summary.primaryMuscles.join(', ')}` : ''}${summary.equipment?.length ? `; equipment: ${summary.equipment.join(', ')}` : ''}`)
  }
  lines.push(`${summary.setsLoggedSoFar} set(s) logged so far this exercise today.`)

  if (summary.comparison) {
    const c = summary.comparison
    if (c.modality === 'load_duration') {
      lines.push(`Vs. last session — load: ${c.loadStatus}, duration held: ${c.durationStatus}.`)
    } else if (c.status === 'insufficient_data') {
      lines.push('Not enough matching data yet to compare against the previous session.')
    } else if (c.modality === 'load_reps') {
      lines.push(`Vs. last session: ${c.sameLoad ? 'same load' : 'different load'}, ${c.currentRepsSoFar} reps so far vs. ${c.previousRepsAtSameSetCount} at the same point last time — ${c.status}.`)
    } else if (c.modality === 'reps_only') {
      lines.push(`Vs. last session: ${c.currentRepsSoFar} reps so far vs. ${c.previousRepsAtSameSetCount} at the same point last time — ${c.status}.`)
    } else {
      lines.push(`Vs. last session: ${c.currentDurationSoFarSeconds}s so far vs. ${c.previousDurationAtSameSetCountSeconds}s at the same point last time — ${c.status}.`)
    }
  }

  if (summary.trend) {
    const t = summary.trend
    if (t.modality === 'load_duration') {
      lines.push(`Recent trend (last up to 3 sessions) — load: ${t.loadTrend}, duration: ${t.durationTrend}.`)
    } else {
      lines.push(`Recent trend (last up to 3 sessions): ${t.trend}.`)
    }
  }

  return lines.join('\n')
}

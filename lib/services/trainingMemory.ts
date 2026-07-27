import type { SupabaseClient } from '@supabase/supabase-js'
import {
  getWorkoutHistory, getTrainingSummary, getExercisePerformanceHistory, getWorkoutSession,
  type WorkoutContext, type ExercisePrescriptionSnapshot, type WorkoutSetRow,
} from './workout'
import { computeSessionDurationSeconds, formatPerformance, type WorkoutAssistantActiveContext } from '@/lib/individual/workoutUi'
import type { TrackingModality } from '@/lib/individual/exerciseLibrary'

// Phase 2F Part 11/12/13 — the ONE bounded, structured training-memory
// shape both Individual VYRA and Gym's AI Trainer consume (Part 16: shared
// computation, two thin call sites). Never a dump of raw workout rows —
// every list here has an explicit, documented cap that stays flat
// regardless of how many years of history a member has.
//
// Bounds chosen (reported in full in the Phase 2F final report):
//   - RECENT_WORKOUTS_LIMIT = 5   (enough to ground "how's training been
//     going," cheap enough to always include)
//   - EXERCISE_HISTORY_SESSIONS_LIMIT = 3, and ONLY for the single
//     currently-active exercise (if any) — not every exercise in the
//     session, to keep the query cost fixed at "3 extra queries when
//     relevant" rather than scaling with session size.
//   - Adherence window = 30 days.
//   - `workoutsThisWeek` is derived from the already-fetched recentWorkouts
//     (last 7 days of those 5) rather than a separate query — an accepted
//     undercount for members training more than 5x/week, not a new fetch.

const RECENT_WORKOUTS_LIMIT = 5
const EXERCISE_HISTORY_SESSIONS_LIMIT = 3
const ADHERENCE_WINDOW_DAYS = 30

export interface TrainingMemoryRecentWorkout {
  sessionId: string
  dayLabel: string
  startedAt: string
  status: 'completed' | 'abandoned'
  durationSeconds: number
  exercisesCompleted: number
  exercisesTotal: number
}

export interface TrainingMemoryExerciseHistory {
  exerciseName: string
  modality: TrackingModality
  sessions: { startedAt: string; sets: WorkoutSetRow[] }[]
}

export interface TrainingMemoryAdherence {
  completedWorkouts: number
  abandonedWorkouts: number
  completionRate: number
  workoutsThisWeek: number
  lastWorkoutAt: string | null
}

export interface TrainingMemoryCurrentWorkout {
  sessionId: string
  dayLabel: string
  exerciseId: string | null
  exerciseName: string | null
  prescription: ExercisePrescriptionSnapshot | null
  setsLoggedSoFar: number
  previousPerformance: WorkoutSetRow[]
  // Phase 3C — additive. `setsLoggedSoFar` was already here as a count;
  // these expose the ACTUAL logged values for today's active exercise (the
  // session bundle already has them — lib/vyra/workoutIntelligence.ts needs
  // real numbers, not just a count, to build a same-session comparison
  // against `previousPerformance`) and the modality that governs how those
  // sets may be compared (never mixed across load_reps/reps_only/duration/
  // load_duration).
  sets: WorkoutSetRow[]
  modality: TrackingModality | null
}

export interface TrainingMemory {
  recentWorkouts: TrainingMemoryRecentWorkout[]
  exerciseHistory: Record<string, TrainingMemoryExerciseHistory>
  adherence: TrainingMemoryAdherence
  currentWorkout: TrainingMemoryCurrentWorkout | null
}

export interface AssembleTrainingMemoryOptions {
  /** Server-verified against the caller's own profile inside getWorkoutSession
   *  — an id belonging to someone else (or a stale/finished session) simply
   *  yields currentWorkout: null, never an error (Part 3). */
  activeContext?: WorkoutAssistantActiveContext
}

export async function assembleTrainingMemory(
  supabase: SupabaseClient,
  userId: string,
  context: WorkoutContext,
  opts: AssembleTrainingMemoryOptions = {},
): Promise<TrainingMemory> {
  const [historyResult, summaryResult] = await Promise.all([
    getWorkoutHistory(supabase, userId, context, RECENT_WORKOUTS_LIMIT),
    getTrainingSummary(supabase, userId, context, ADHERENCE_WINDOW_DAYS),
  ])

  const recentWorkouts: TrainingMemoryRecentWorkout[] = historyResult.ok
    ? historyResult.data.map(item => ({
      sessionId: item.id,
      dayLabel: item.source_day_label,
      startedAt: item.started_at,
      status: item.status,
      durationSeconds: computeSessionDurationSeconds(item.started_at, item.completed_at ?? item.abandoned_at ?? item.started_at),
      exercisesCompleted: item.completedExerciseCount,
      exercisesTotal: item.exerciseCount,
    }))
    : []

  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000
  const workoutsThisWeek = recentWorkouts.filter(w => new Date(w.startedAt).getTime() >= sevenDaysAgo).length

  const adherence: TrainingMemoryAdherence = summaryResult.ok
    ? {
      completedWorkouts: summaryResult.data.completedWorkouts,
      abandonedWorkouts: summaryResult.data.abandonedWorkouts,
      completionRate: summaryResult.data.completionRate,
      workoutsThisWeek,
      lastWorkoutAt: summaryResult.data.mostRecentWorkout?.startedAt ?? null,
    }
    : { completedWorkouts: 0, abandonedWorkouts: 0, completionRate: 0, workoutsThisWeek, lastWorkoutAt: null }

  const exerciseHistory: Record<string, TrainingMemoryExerciseHistory> = {}
  const activeExerciseId = opts.activeContext?.exerciseId
  let previousPerformanceForActiveExercise: WorkoutSetRow[] = []

  if (activeExerciseId) {
    const perfResult = await getExercisePerformanceHistory(supabase, userId, context, activeExerciseId, EXERCISE_HISTORY_SESSIONS_LIMIT)
    if (perfResult.ok && perfResult.data.length > 0) {
      previousPerformanceForActiveExercise = perfResult.data[0].sets
      exerciseHistory[activeExerciseId] = {
        exerciseName: perfResult.data[0].exerciseName,
        modality: perfResult.data[0].tracking_modality,
        sessions: perfResult.data.map(s => ({ startedAt: s.startedAt, sets: s.sets })),
      }
    }
  }

  let currentWorkout: TrainingMemoryCurrentWorkout | null = null
  if (opts.activeContext?.sessionId) {
    const sessionResult = await getWorkoutSession(supabase, userId, context, opts.activeContext.sessionId)
    if (sessionResult.ok) {
      const bundle = sessionResult.data
      const activeExercise = activeExerciseId ? bundle.exercises.find(e => e.exercise_id === activeExerciseId) : undefined
      // The session bundle's snapshot is the freshest canonical name/modality
      // for THIS member's plan — prefer it over the performance-history rows
      // if both are present (they should always agree; this is defense in
      // depth, not a correction).
      if (activeExercise && activeExerciseId && exerciseHistory[activeExerciseId]) {
        exerciseHistory[activeExerciseId].exerciseName = activeExercise.exercise_name
        exerciseHistory[activeExerciseId].modality = activeExercise.tracking_modality
      }
      currentWorkout = {
        sessionId: bundle.session.id,
        dayLabel: bundle.session.source_day_label,
        exerciseId: activeExercise?.exercise_id ?? null,
        exerciseName: activeExercise?.exercise_name ?? null,
        prescription: activeExercise?.prescription ?? null,
        setsLoggedSoFar: activeExercise?.sets.length ?? 0,
        previousPerformance: previousPerformanceForActiveExercise,
        sets: activeExercise?.sets ?? [],
        modality: activeExercise?.tracking_modality ?? null,
      }
    }
  }

  return { recentWorkouts, exerciseHistory, adherence, currentWorkout }
}

/** Compact, bounded prompt-text serialization — mirrors
 *  lib/individual/vyraContext.ts's serializeVyraContext style, never the raw
 *  object. Shared so Individual and Gym render the exact same training-facts
 *  text. */
export function serializeTrainingMemory(memory: TrainingMemory): string {
  const lines: string[] = []

  if (memory.recentWorkouts.length === 0) {
    lines.push('No workout history logged yet.')
  } else {
    lines.push(`Adherence (last ${memory.recentWorkouts.length} logged, last 30 days): ${memory.adherence.completedWorkouts} completed, ${memory.adherence.abandonedWorkouts} abandoned (${Math.round(memory.adherence.completionRate * 100)}% completion), ${memory.adherence.workoutsThisWeek} this week, last workout ${memory.adherence.lastWorkoutAt ?? 'unknown'}.`)
    lines.push('Recent workouts (most recent first):')
    for (const w of memory.recentWorkouts) {
      const minutes = Math.round(w.durationSeconds / 60)
      lines.push(`  - ${w.dayLabel} (${new Date(w.startedAt).toLocaleDateString('en-GB')}, ${w.status}, ${minutes} min, ${w.exercisesCompleted}/${w.exercisesTotal} exercises completed)`)
    }
  }

  const exerciseEntries = Object.values(memory.exerciseHistory)
  for (const ex of exerciseEntries) {
    if (ex.sessions.length === 0) continue
    lines.push(`Recent performance for ${ex.exerciseName}:`)
    for (const s of ex.sessions) {
      const setsText = s.sets.map(set => formatPerformance(ex.modality, set)).join(', ')
      lines.push(`  - ${new Date(s.startedAt).toLocaleDateString('en-GB')}: ${setsText || 'no sets logged'}`)
    }
  }

  if (memory.currentWorkout) {
    const cw = memory.currentWorkout
    lines.push(`ACTIVE WORKOUT right now: "${cw.dayLabel}" (session ${cw.sessionId}).`)
    if (cw.exerciseName) {
      lines.push(`Currently on: ${cw.exerciseName}${cw.prescription ? ` — prescribed ${cw.prescription.sets} sets × ${cw.prescription.reps}` : ''}, ${cw.setsLoggedSoFar} set(s) logged so far this exercise.`)
    }
  }

  return lines.join('\n')
}

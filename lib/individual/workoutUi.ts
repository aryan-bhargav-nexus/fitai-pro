import type { TrackingModality, ExerciseStatus } from '@/lib/services/workout'

// Vytal Individual — Workout Logger UI business logic (Phase 2D). Pure,
// dependency-free, no React/DOM — every rule the logger screen needs that
// isn't a straight API call lives here so it's directly unit-testable
// without a browser test harness (this repo has none — see __tests__/
// workoutUi.test.ts).

// ============================================================
// Modality → which fields a set row shows (Parts 5–8)
// ============================================================

export interface ModalityFields {
  showLoad: boolean
  showReps: boolean
  showDuration: boolean
}

export function modalityFields(modality: TrackingModality): ModalityFields {
  switch (modality) {
    case 'load_reps': return { showLoad: true, showReps: true, showDuration: false }
    case 'reps_only': return { showLoad: false, showReps: true, showDuration: false }
    case 'duration': return { showLoad: false, showReps: false, showDuration: true }
    case 'load_duration': return { showLoad: true, showReps: false, showDuration: true }
  }
}

function formatNumber(n: number): string {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100)
}

interface MinimalSet {
  actual_load: number | null
  actual_reps: number | null
  actual_duration_seconds: number | null
}

// Part 13 — "Last: 75kg × 10" / "Last: 16 reps" / "Last: 45 sec" /
// "Last: 24kg × 40 sec". Never invents data: an absent/incomplete previous
// set renders as the subtle em dash the brief specifies, never a guess.
export function formatPerformance(modality: TrackingModality, set: MinimalSet | null | undefined): string {
  if (!set) return '—'
  switch (modality) {
    case 'load_reps':
      if (set.actual_load == null || set.actual_reps == null) return '—'
      return `${formatNumber(set.actual_load)}kg × ${set.actual_reps}`
    case 'reps_only':
      if (set.actual_reps == null) return '—'
      return `${set.actual_reps} reps`
    case 'duration':
      if (set.actual_duration_seconds == null) return '—'
      return `${set.actual_duration_seconds} sec`
    case 'load_duration':
      if (set.actual_load == null || set.actual_duration_seconds == null) return '—'
      return `${formatNumber(set.actual_load)}kg × ${set.actual_duration_seconds} sec`
  }
}

// ============================================================
// Part 9 — prescribed set rows + "+ Add Set" / delete
// ============================================================

/** Rows shown for an exercise: at least the prescribed count, extended to
 *  cover any already-logged set_number (e.g. resuming a workout that has
 *  more sets logged than originally prescribed), plus any rows the user has
 *  added this session that haven't been logged yet. */
export function computeVisibleSetNumbers(prescribedSets: number, loggedSetNumbers: number[], extraRows: number): number[] {
  const maxLogged = loggedSetNumbers.length ? Math.max(...loggedSetNumbers) : 0
  const count = Math.max(prescribedSets, maxLogged, 0) + Math.max(extraRows, 0)
  return Array.from({ length: count }, (_, i) => i + 1)
}

/** Deleting a row only shrinks the visible list when it's a trailing,
 *  user-added row beyond the prescription — deleting a prescribed row just
 *  clears it back to empty (Part 12: never make prescribed structure
 *  disappear, only genuinely extra rows). */
export function shouldCollapseRowOnDelete(setNumber: number, prescribedSets: number, currentVisibleCount: number): boolean {
  return setNumber > prescribedSets && setNumber === currentVisibleCount
}

// ============================================================
// Part 4 — elapsed time from workout_sessions.started_at, never a
// client-side counter starting at zero.
// ============================================================

export function computeElapsedSeconds(startedAt: string, now: Date = new Date()): number {
  const started = new Date(startedAt).getTime()
  return Math.max(0, Math.floor((now.getTime() - started) / 1000))
}

export function formatElapsed(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  const s = totalSeconds % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`
}

// ============================================================
// Part 14/17 — exercise progress + finish/summary counts
// ============================================================

export interface ExerciseCounts {
  total: number
  completed: number
  skipped: number
  pending: number
}

export function computeExerciseCounts(exercises: { status: ExerciseStatus }[]): ExerciseCounts {
  return {
    total: exercises.length,
    completed: exercises.filter(e => e.status === 'completed').length,
    skipped: exercises.filter(e => e.status === 'skipped').length,
    pending: exercises.filter(e => e.status === 'pending').length,
  }
}

/** Part 19 (resume) / Part 6 (initial load): the exercise the logger opens
 *  to — the first still-pending one, or the first exercise if every
 *  exercise already has a terminal status. */
export function resolveInitialExerciseIndex(exercises: { status: ExerciseStatus }[]): number {
  const idx = exercises.findIndex(e => e.status === 'pending')
  return idx === -1 ? 0 : idx
}

export interface WorkoutSummaryData {
  durationSeconds: number
  exercisesCompleted: number
  exercisesSkipped: number
  exercisesIncomplete: number
  totalSetsLogged: number
  totalVolumeKg: number
}

// Part 17 — deliberately simple: volume is load × reps summed over
// load_reps sets only (the one modality where that product is meaningful).
// Not a general analytics engine — no PRs, no per-exercise breakdown.
export function computeWorkoutSummary(
  exercises: { status: ExerciseStatus; sets: { actual_load: number | null; actual_reps: number | null }[] }[],
  startedAt: string,
  completedAt: string,
): WorkoutSummaryData {
  const counts = computeExerciseCounts(exercises)
  const totalSetsLogged = exercises.reduce((sum, e) => sum + e.sets.length, 0)
  const totalVolumeKg = exercises.reduce(
    (sum, e) => sum + e.sets.reduce((s, set) => s + (set.actual_load != null && set.actual_reps != null ? set.actual_load * set.actual_reps : 0), 0),
    0,
  )
  return {
    durationSeconds: Math.max(0, Math.floor((new Date(completedAt).getTime() - new Date(startedAt).getTime()) / 1000)),
    exercisesCompleted: counts.completed,
    exercisesSkipped: counts.skipped,
    exercisesIncomplete: counts.pending,
    totalSetsLogged,
    totalVolumeKg: Math.round(totalVolumeKg * 100) / 100,
  }
}

// ============================================================
// Part 15 — skip reasons (lightweight, no AI behavior)
// ============================================================

export const SKIP_REASONS = [
  'Equipment unavailable',
  'Pain/discomfort',
  'Too fatigued',
  'Short on time',
  'Other',
] as const
export type SkipReason = (typeof SKIP_REASONS)[number]

// ============================================================
// Phase 2F Part 6 — historical-session duration. Same math as
// computeWorkoutSummary's durationSeconds, factored out standalone so the
// History UI can compute a completed/abandoned session's duration
// (started_at -> completed_at ?? abandoned_at) without needing a full
// exercises array.
// ============================================================

export function computeSessionDurationSeconds(startedAt: string, endedAt: string): number {
  return Math.max(0, Math.floor((new Date(endedAt).getTime() - new Date(startedAt).getTime()) / 1000))
}

// ============================================================
// Phase 2F Part 2/14 — VYRA/AI Trainer suggested-question rule, and the
// structured "active exercise" context passed alongside it. Shared between
// Individual (VYRA) and Gym (AI Trainer) — both trigger sites use the exact
// same primary question and the exact same context shape (Part 16).
// ============================================================

/** Product rule: opening the assistant from an active exercise defaults the
 *  suggested question to "How do I do [canonical name]?" — never a fuzzy
 *  guess, never "How do I do undefined?" (Part 2). `exerciseName` must
 *  already be the canonical snapshot stored on the session_exercise row. */
export function primaryAssistantQuestion(exerciseName: string | null | undefined): string | null {
  const trimmed = exerciseName?.trim()
  return trimmed ? `How do I do ${trimmed}?` : null
}

/** Structured, server-verified context (Part 3) — the client only ever
 *  supplies ids; the server independently resolves and owns-checks them
 *  before trusting anything derived from `exerciseId`/`sessionId`. */
export interface WorkoutAssistantActiveContext {
  surface: 'workout'
  sessionId: string
  exerciseId?: string
}

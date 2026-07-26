import { describe, it, expect } from 'vitest'
import {
  modalityFields, formatPerformance, computeVisibleSetNumbers, shouldCollapseRowOnDelete,
  computeElapsedSeconds, formatElapsed, computeExerciseCounts, resolveInitialExerciseIndex,
  computeWorkoutSummary, SKIP_REASONS, computeSessionDurationSeconds, primaryAssistantQuestion,
} from '@/lib/individual/workoutUi'

describe('modalityFields — Parts 5–8, which inputs each modality shows', () => {
  it('load_reps shows load + reps, not duration', () => {
    expect(modalityFields('load_reps')).toEqual({ showLoad: true, showReps: true, showDuration: false })
  })
  it('reps_only shows reps only — never a fake load field', () => {
    expect(modalityFields('reps_only')).toEqual({ showLoad: false, showReps: true, showDuration: false })
  })
  it('duration shows duration only', () => {
    expect(modalityFields('duration')).toEqual({ showLoad: false, showReps: false, showDuration: true })
  })
  it('load_duration shows load + duration, never reps', () => {
    expect(modalityFields('load_duration')).toEqual({ showLoad: true, showReps: false, showDuration: true })
  })
})

describe('formatPerformance — Part 13, "Last: ..." formatting', () => {
  it('formats load_reps as "75kg × 10"', () => {
    expect(formatPerformance('load_reps', { actual_load: 75, actual_reps: 10, actual_duration_seconds: null })).toBe('75kg × 10')
  })
  it('formats reps_only as "16 reps"', () => {
    expect(formatPerformance('reps_only', { actual_load: null, actual_reps: 16, actual_duration_seconds: null })).toBe('16 reps')
  })
  it('formats duration as "45 sec"', () => {
    expect(formatPerformance('duration', { actual_load: null, actual_reps: null, actual_duration_seconds: 45 })).toBe('45 sec')
  })
  it('formats load_duration as "24kg × 40 sec"', () => {
    expect(formatPerformance('load_duration', { actual_load: 24, actual_reps: null, actual_duration_seconds: 40 })).toBe('24kg × 40 sec')
  })
  it('never invents data — no previous set renders as the subtle placeholder', () => {
    expect(formatPerformance('load_reps', undefined)).toBe('—')
    expect(formatPerformance('load_reps', null)).toBe('—')
  })
  it('formats a non-integer load without trailing zeros', () => {
    expect(formatPerformance('load_reps', { actual_load: 62.5, actual_reps: 8, actual_duration_seconds: null })).toBe('62.5kg × 8')
  })
})

describe('computeVisibleSetNumbers — Part 9, prescribed rows + extras', () => {
  it('shows exactly the prescribed count with nothing logged yet', () => {
    expect(computeVisibleSetNumbers(3, [], 0)).toEqual([1, 2, 3])
  })
  it('extends to cover a resumed set number beyond the prescription', () => {
    expect(computeVisibleSetNumbers(3, [1, 2, 3, 4], 0)).toEqual([1, 2, 3, 4])
  })
  it('adds rows via the extraRows count (+ Add Set)', () => {
    expect(computeVisibleSetNumbers(3, [1, 2, 3], 1)).toEqual([1, 2, 3, 4])
  })
})

describe('shouldCollapseRowOnDelete — Part 12, only genuinely extra trailing rows collapse', () => {
  it('collapses a trailing row beyond the prescription', () => {
    expect(shouldCollapseRowOnDelete(4, 3, 4)).toBe(true)
  })
  it('does not collapse a prescribed row — it just clears back to empty', () => {
    expect(shouldCollapseRowOnDelete(2, 3, 3)).toBe(false)
  })
  it('does not collapse a non-trailing extra row (deleting the middle one)', () => {
    expect(shouldCollapseRowOnDelete(4, 3, 5)).toBe(false)
  })
})

describe('computeElapsedSeconds / formatElapsed — Part 4, timer from started_at', () => {
  it('computes elapsed seconds from the DB timestamp, not a local counter', () => {
    const startedAt = new Date('2026-01-01T10:00:00Z').toISOString()
    const now = new Date('2026-01-01T10:12:30Z')
    expect(computeElapsedSeconds(startedAt, now)).toBe(750)
  })
  it('a refresh recomputes ~the same elapsed time from the same started_at', () => {
    const startedAt = new Date('2026-01-01T10:00:00Z').toISOString()
    const beforeRefresh = computeElapsedSeconds(startedAt, new Date('2026-01-01T10:12:00Z'))
    const afterRefresh = computeElapsedSeconds(startedAt, new Date('2026-01-01T10:12:05Z'))
    expect(afterRefresh).toBeGreaterThanOrEqual(beforeRefresh)
    expect(afterRefresh - beforeRefresh).toBeLessThan(10)
  })
  it('formats under an hour as m:ss', () => {
    expect(formatElapsed(750)).toBe('12:30')
    expect(formatElapsed(5)).toBe('0:05')
  })
  it('formats an hour or more as h:mm:ss', () => {
    expect(formatElapsed(3725)).toBe('1:02:05')
  })
  it('never goes negative for a clock-skewed started_at in the future', () => {
    const startedAt = new Date('2026-01-01T10:00:10Z').toISOString()
    expect(computeElapsedSeconds(startedAt, new Date('2026-01-01T10:00:00Z'))).toBe(0)
  })
})

describe('computeExerciseCounts / resolveInitialExerciseIndex — Part 14, progress + resume', () => {
  it('counts completed/skipped/pending', () => {
    const exercises = [{ status: 'completed' as const }, { status: 'skipped' as const }, { status: 'pending' as const }, { status: 'pending' as const }]
    expect(computeExerciseCounts(exercises)).toEqual({ total: 4, completed: 1, skipped: 1, pending: 2 })
  })
  it('resolves to the first pending exercise', () => {
    const exercises = [{ status: 'completed' as const }, { status: 'skipped' as const }, { status: 'pending' as const }]
    expect(resolveInitialExerciseIndex(exercises)).toBe(2)
  })
  it('resolves to index 0 when every exercise already has a terminal status (resume after finishing them all)', () => {
    const exercises = [{ status: 'completed' as const }, { status: 'skipped' as const }]
    expect(resolveInitialExerciseIndex(exercises)).toBe(0)
  })
})

describe('computeWorkoutSummary — Part 17', () => {
  it('computes duration, counts, total sets, and load_reps volume', () => {
    const exercises = [
      { status: 'completed' as const, sets: [{ actual_load: 60, actual_reps: 8 }, { actual_load: 62.5, actual_reps: 8 }] },
      { status: 'skipped' as const, sets: [] },
      { status: 'pending' as const, sets: [{ actual_load: null, actual_reps: 20 }] }, // reps_only set — not counted in volume
    ]
    const summary = computeWorkoutSummary(exercises, '2026-01-01T10:00:00Z', '2026-01-01T10:45:00Z')
    expect(summary.durationSeconds).toBe(2700)
    expect(summary.exercisesCompleted).toBe(1)
    expect(summary.exercisesSkipped).toBe(1)
    expect(summary.exercisesIncomplete).toBe(1)
    expect(summary.totalSetsLogged).toBe(3)
    expect(summary.totalVolumeKg).toBe(60 * 8 + 62.5 * 8)
  })
})

describe('SKIP_REASONS — Part 15', () => {
  it('offers exactly the 5 lightweight reasons, ending with an open-ended "Other"', () => {
    expect(SKIP_REASONS).toHaveLength(5)
    expect(SKIP_REASONS[SKIP_REASONS.length - 1]).toBe('Other')
  })
})

describe('computeSessionDurationSeconds — Phase 2F Part 6, historical session duration', () => {
  it('computes started_at -> completed_at duration', () => {
    expect(computeSessionDurationSeconds('2026-01-01T10:00:00Z', '2026-01-01T10:42:00Z')).toBe(2520)
  })
  it('computes started_at -> abandoned_at duration', () => {
    expect(computeSessionDurationSeconds('2026-01-01T10:00:00Z', '2026-01-01T10:05:00Z')).toBe(300)
  })
  it('never goes negative', () => {
    expect(computeSessionDurationSeconds('2026-01-01T10:00:10Z', '2026-01-01T10:00:00Z')).toBe(0)
  })
})

describe('primaryAssistantQuestion — Phase 2F Part 2/14, the VYRA/AI Trainer suggested-question rule', () => {
  it('defaults to "How do I do [canonical name]?" for an active exercise', () => {
    expect(primaryAssistantQuestion('Barbell Bench Press')).toBe('How do I do Barbell Bench Press?')
    expect(primaryAssistantQuestion('Bulgarian Split Squat')).toBe('How do I do Bulgarian Split Squat?')
    expect(primaryAssistantQuestion('Plank')).toBe('How do I do Plank?')
  })
  it('never produces "How do I do undefined?" — returns null for a missing name instead', () => {
    expect(primaryAssistantQuestion(null)).toBeNull()
    expect(primaryAssistantQuestion(undefined)).toBeNull()
    expect(primaryAssistantQuestion('')).toBeNull()
    expect(primaryAssistantQuestion('   ')).toBeNull()
  })
})

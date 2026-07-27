import { describe, it, expect } from 'vitest'
import {
  compareExercisePerformance, classifyTrend, summarizeCurrentExercise, serializeCurrentExerciseSummary,
} from '@/lib/vyra/workoutIntelligence'
import type { WorkoutSetRow } from '@/lib/services/workout'
import type { TrainingMemoryCurrentWorkout, TrainingMemoryExerciseHistory } from '@/lib/services/trainingMemory'

function set(overrides: Partial<WorkoutSetRow> = {}): WorkoutSetRow {
  return {
    id: 'set-1', session_exercise_id: 'se-1', set_number: 1, set_type: 'working',
    actual_load: null, actual_reps: null, actual_duration_seconds: null,
    completed: true, notes: null, logged_at: '2026-01-01T00:00:00Z',
    created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

// Phase 3C Part 5/6/7/8/9 — deterministic workout intelligence: modality-
// aware comparison, trend categories, and the active-exercise fact bundle.
// Pure functions throughout — no DB, no model call.
describe('compareExercisePerformance — Phase 3C Part 6', () => {
  it('load_reps: matching_previous — the task\'s own example (80kg x8, x8, x7 vs 80x8, 80x8)', () => {
    const previous = [set({ actual_load: 80, actual_reps: 8 }), set({ actual_load: 80, actual_reps: 8 }), set({ actual_load: 80, actual_reps: 7 })]
    const current = [set({ actual_load: 80, actual_reps: 8 }), set({ actual_load: 80, actual_reps: 8 })]
    const result = compareExercisePerformance('load_reps', current, previous)
    expect(result.modality).toBe('load_reps')
    if (result.modality !== 'load_reps') throw new Error('unreachable')
    expect(result.sameLoad).toBe(true)
    expect(result.currentRepsSoFar).toBe(16)
    expect(result.previousRepsAtSameSetCount).toBe(16)
    expect(result.status).toBe('matching_previous')
  })

  it('load_reps: ahead_of_previous when reps so far exceed the same point last time at the same load', () => {
    const previous = [set({ actual_load: 80, actual_reps: 6 }), set({ actual_load: 80, actual_reps: 6 })]
    const current = [set({ actual_load: 80, actual_reps: 8 }), set({ actual_load: 80, actual_reps: 8 })]
    const result = compareExercisePerformance('load_reps', current, previous)
    if (result.modality !== 'load_reps') throw new Error('unreachable')
    expect(result.status).toBe('ahead_of_previous')
  })

  it('load_reps: behind_previous when reps so far are fewer at the same load', () => {
    const previous = [set({ actual_load: 80, actual_reps: 8 })]
    const current = [set({ actual_load: 80, actual_reps: 5 })]
    const result = compareExercisePerformance('load_reps', current, previous)
    if (result.modality !== 'load_reps') throw new Error('unreachable')
    expect(result.status).toBe('behind_previous')
  })

  it('load_reps: a heavier load is ahead_of_previous even with fewer reps (classified on load, not reps, when loads differ)', () => {
    const previous = [set({ actual_load: 70, actual_reps: 10 })]
    const current = [set({ actual_load: 80, actual_reps: 6 })]
    const result = compareExercisePerformance('load_reps', current, previous)
    if (result.modality !== 'load_reps') throw new Error('unreachable')
    expect(result.sameLoad).toBe(false)
    expect(result.status).toBe('ahead_of_previous')
  })

  it('reps_only: compares total reps at the same set count', () => {
    const previous = [set({ actual_reps: 10 }), set({ actual_reps: 10 })]
    const current = [set({ actual_reps: 12 }), set({ actual_reps: 12 })]
    const result = compareExercisePerformance('reps_only', current, previous)
    if (result.modality !== 'reps_only') throw new Error('unreachable')
    expect(result.currentRepsSoFar).toBe(24)
    expect(result.previousRepsAtSameSetCount).toBe(20)
    expect(result.status).toBe('ahead_of_previous')
  })

  it('duration: compares total held seconds at the same set count', () => {
    const previous = [set({ actual_duration_seconds: 30 })]
    const current = [set({ actual_duration_seconds: 45 })]
    const result = compareExercisePerformance('duration', current, previous)
    if (result.modality !== 'duration') throw new Error('unreachable')
    expect(result.currentDurationSoFarSeconds).toBe(45)
    expect(result.previousDurationAtSameSetCountSeconds).toBe(30)
    expect(result.status).toBe('ahead_of_previous')
  })

  it('load_duration: load and duration are compared on independent axes, never merged into one status', () => {
    const previous = [set({ actual_load: 24, actual_duration_seconds: 40 })]
    const current = [set({ actual_load: 28, actual_duration_seconds: 30 })]
    const result = compareExercisePerformance('load_duration', current, previous)
    if (result.modality !== 'load_duration') throw new Error('unreachable')
    expect(result.loadStatus).toBe('ahead_of_previous')
    expect(result.durationStatus).toBe('behind_previous')
  })

  it('insufficient_data when there is no previous performance to compare against', () => {
    const current = [set({ actual_load: 80, actual_reps: 8 })]
    const result = compareExercisePerformance('load_reps', current, [])
    if (result.modality !== 'load_reps') throw new Error('unreachable')
    expect(result.status).toBe('insufficient_data')
  })

  it('insufficient_data when nothing has been logged yet today', () => {
    const previous = [set({ actual_load: 80, actual_reps: 8 })]
    const result = compareExercisePerformance('load_reps', [], previous)
    if (result.modality !== 'load_reps') throw new Error('unreachable')
    expect(result.status).toBe('insufficient_data')
  })

  it('never mixes reps_only and load_reps math for the same call — status stays per-modality', () => {
    const previous = [set({ actual_reps: 10 })]
    const current = [set({ actual_reps: 12 })]
    const result = compareExercisePerformance('reps_only', current, previous)
    expect(result.modality).toBe('reps_only')
    expect('sameLoad' in result).toBe(false)
  })
})

describe('classifyTrend — Phase 3C Part 7', () => {
  it('insufficient_data with fewer than 2 usable sessions', () => {
    const sessions = [{ startedAt: '2026-01-03', sets: [set({ actual_load: 80, actual_reps: 8 })] }]
    const trend = classifyTrend('load_reps', sessions)
    expect(trend).toEqual({ modality: 'load_reps', trend: 'insufficient_data' })
  })

  it('improving when volume increases across sessions (most-recent-first input)', () => {
    const sessions = [
      { startedAt: '2026-01-03', sets: [set({ actual_load: 80, actual_reps: 10 })] }, // vol 800, most recent
      { startedAt: '2026-01-01', sets: [set({ actual_load: 70, actual_reps: 10 })] }, // vol 700, oldest
    ]
    const trend = classifyTrend('load_reps', sessions)
    expect(trend).toEqual({ modality: 'load_reps', trend: 'improving' })
  })

  it('declining when volume decreases across sessions', () => {
    const sessions = [
      { startedAt: '2026-01-03', sets: [set({ actual_load: 60, actual_reps: 8 })] },
      { startedAt: '2026-01-01', sets: [set({ actual_load: 80, actual_reps: 8 })] },
    ]
    const trend = classifyTrend('load_reps', sessions)
    expect(trend).toEqual({ modality: 'load_reps', trend: 'declining' })
  })

  it('stable when 3 sessions give a mixed (non-consistent) signal — never overclaims from 3 data points', () => {
    const sessions = [
      { startedAt: '2026-01-05', sets: [set({ actual_load: 80, actual_reps: 8 })] }, // 640
      { startedAt: '2026-01-03', sets: [set({ actual_load: 60, actual_reps: 8 })] }, // 480 (down from prior... but up from below)
      { startedAt: '2026-01-01', sets: [set({ actual_load: 80, actual_reps: 8 })] }, // 640
    ]
    const trend = classifyTrend('load_reps', sessions)
    expect(trend).toEqual({ modality: 'load_reps', trend: 'stable' })
  })

  it('load_duration never collapses to one trend — reports load and duration trends independently', () => {
    const sessions = [
      { startedAt: '2026-01-03', sets: [set({ actual_load: 28, actual_duration_seconds: 20 })] },
      { startedAt: '2026-01-01', sets: [set({ actual_load: 24, actual_duration_seconds: 40 })] },
    ]
    const trend = classifyTrend('load_duration', sessions)
    expect(trend).toEqual({ modality: 'load_duration', loadTrend: 'improving', durationTrend: 'declining' })
  })

  it('duration modality trends on held-seconds, never conflated with reps_only\'s rep-count axis', () => {
    const sessions = [
      { startedAt: '2026-01-03', sets: [set({ actual_duration_seconds: 60 })] },
      { startedAt: '2026-01-01', sets: [set({ actual_duration_seconds: 40 })] },
    ]
    const trend = classifyTrend('duration', sessions)
    expect(trend).toEqual({ modality: 'duration', trend: 'improving' })
  })
})

describe('summarizeCurrentExercise / serializeCurrentExerciseSummary — Phase 3C Part 8/9', () => {
  function currentWorkout(overrides: Partial<TrainingMemoryCurrentWorkout> = {}): TrainingMemoryCurrentWorkout {
    return {
      sessionId: 'sess-1', dayLabel: 'Monday', exerciseId: 'barbell_bench_press', exerciseName: 'Barbell Bench Press',
      prescription: { sets: 3, reps: '8-10' } as any, setsLoggedSoFar: 2,
      previousPerformance: [set({ actual_load: 80, actual_reps: 8 }), set({ actual_load: 80, actual_reps: 8 }), set({ actual_load: 80, actual_reps: 7 })],
      sets: [set({ actual_load: 80, actual_reps: 8 }), set({ actual_load: 80, actual_reps: 8 })],
      modality: 'load_reps',
      ...overrides,
    }
  }

  it('returns null when there is no active exercise', () => {
    expect(summarizeCurrentExercise(null, {})).toBeNull()
  })

  it('includes prescription, catalog facts, comparison and trend for a real active exercise', () => {
    const history: Record<string, TrainingMemoryExerciseHistory> = {
      barbell_bench_press: {
        exerciseName: 'Barbell Bench Press', modality: 'load_reps',
        sessions: [
          { startedAt: '2026-01-03', sets: [set({ actual_load: 80, actual_reps: 8 })] },
          { startedAt: '2026-01-01', sets: [set({ actual_load: 75, actual_reps: 8 })] },
        ],
      },
    }
    const summary = summarizeCurrentExercise(currentWorkout(), history)
    expect(summary).not.toBeNull()
    expect(summary!.exerciseName).toBe('Barbell Bench Press')
    expect(summary!.movementPattern).toBeTruthy()
    expect(summary!.comparison).not.toBeNull()
    expect(summary!.trend).not.toBeNull()

    const text = serializeCurrentExerciseSummary(summary!)
    expect(text).toContain('Barbell Bench Press')
    expect(text).toContain('2 set(s) logged so far')
    expect(() => serializeCurrentExerciseSummary(summary!)).not.toThrow()
  })

  it('handles no previous performance safely — comparison is insufficient_data, never a crash', () => {
    const summary = summarizeCurrentExercise(currentWorkout({ previousPerformance: [] }), {})
    expect(summary!.comparison).toMatchObject({ status: 'insufficient_data' })
    expect(summary!.trend).toBeNull()
    expect(() => serializeCurrentExerciseSummary(summary!)).not.toThrow()
  })
})

import { describe, it, expect } from 'vitest'
import { evaluateWorkoutAdherenceDeclining } from '@/lib/signals/rules/workoutAdherenceDeclining'

// Session 2, Part 6 — real logged workout-completion data existed but no
// signal read it (Session 1 finding). Deliberately mirrors
// evaluateAttendanceDeclining's exact 14-vs-14-day comparison shape — no
// "expected workouts per week" figure is fabricated from days_available or
// the plan, since there's no reliable way to know how many sessions a
// member actually intended for a given week.

describe('evaluateWorkoutAdherenceDeclining', () => {
  it('does not trigger for a non-active member', () => {
    const result = evaluateWorkoutAdherenceDeclining({ lifecycleStatus: 'onboarding', recentCompletedCount: 0, previousCompletedCount: 5 })
    expect(result.triggered).toBe(false)
  })

  it('does not trigger below the minimum previous-count baseline (never judges a member with too little history)', () => {
    const result = evaluateWorkoutAdherenceDeclining({ lifecycleStatus: 'active', recentCompletedCount: 0, previousCompletedCount: 2 })
    expect(result.triggered).toBe(false)
  })

  it('does not trigger a modest, non-material change', () => {
    const result = evaluateWorkoutAdherenceDeclining({ lifecycleStatus: 'active', recentCompletedCount: 4, previousCompletedCount: 5 })
    expect(result.triggered).toBe(false)
  })

  it('triggers MEDIUM on a material decline (>=40% drop and >=2 absolute drop)', () => {
    const result = evaluateWorkoutAdherenceDeclining({ lifecycleStatus: 'active', recentCompletedCount: 1, previousCompletedCount: 5 })
    expect(result.triggered).toBe(true)
    expect(result.severity).toBe('medium')
    expect(result.metadata).toMatchObject({ recentCount: 1, previousCount: 5, absoluteDrop: 4 })
  })

  it('never escalates to high severity — a raw count comparison alone is not strong enough evidence for that', () => {
    const result = evaluateWorkoutAdherenceDeclining({ lifecycleStatus: 'active', recentCompletedCount: 0, previousCompletedCount: 20 })
    expect(result.severity).toBe('medium')
  })

  it('requires BOTH the ratio and absolute-drop thresholds — a small baseline with a small absolute drop does not trigger even if the ratio looks dramatic', () => {
    // 1 -> 0 is a 100% drop by ratio but only 1 workout absolute — and previousCount(1) < MIN_PREVIOUS_COUNT(3) anyway.
    const result = evaluateWorkoutAdherenceDeclining({ lifecycleStatus: 'active', recentCompletedCount: 0, previousCompletedCount: 1 })
    expect(result.triggered).toBe(false)
  })

  it('produces workout_session_window evidence with the raw counts, never a database id', () => {
    const result = evaluateWorkoutAdherenceDeclining({ lifecycleStatus: 'active', recentCompletedCount: 1, previousCompletedCount: 6 })
    expect(result.evidence).toHaveLength(1)
    expect(result.evidence[0].sourceType).toBe('workout_session_window')
    expect(result.evidence[0].sourceId).toBeNull()
    expect(result.evidence[0].evidenceData).toMatchObject({ recentCount: 1, previousCount: 6 })
  })

  it('is a pure function: identical input always produces an identical result', () => {
    const input = { lifecycleStatus: 'active', recentCompletedCount: 1, previousCompletedCount: 5, now: new Date('2026-01-01T00:00:00Z') }
    const a = evaluateWorkoutAdherenceDeclining(input)
    const b = evaluateWorkoutAdherenceDeclining(input)
    expect(a).toEqual(b)
  })
})

import { describe, it, expect } from 'vitest'
import { evaluatePositiveConsistency } from '@/lib/signals/rules/positiveConsistency'
import type { CheckinRow } from '@/lib/signals/rules/checkinStreakRule'

function strongCheckin(id: string, daysAgo: number): CheckinRow {
  return {
    id,
    completed_at: new Date(Date.now() - daysAgo * 86400000).toISOString(),
    nutrition_adherence_score: 90,
    workout_difficulty_raw: 3,
  }
}

const STRONG_CHECKINS = [strongCheckin('c1', 0), strongCheckin('c2', 7), strongCheckin('c3', 14)]

describe('evaluatePositiveConsistency', () => {
  it('insufficient check-ins (fewer than 3) never triggers', () => {
    const result = evaluatePositiveConsistency({
      recentCheckins: [strongCheckin('c1', 0), strongCheckin('c2', 7)],
      attendanceCountInWindow: 10,
      hasActiveHighNegativeSignal: false,
    })
    expect(result.triggered).toBe(false)
  })

  it('insufficient attendance never triggers even with strong check-ins', () => {
    const result = evaluatePositiveConsistency({
      recentCheckins: STRONG_CHECKINS,
      attendanceCountInWindow: 3, // below CONSISTENCY_MIN_ATTENDANCE (6)
      hasActiveHighNegativeSignal: false,
    })
    expect(result.triggered).toBe(false)
  })

  it('an active HIGH negative signal suppresses the positive signal entirely', () => {
    const result = evaluatePositiveConsistency({
      recentCheckins: STRONG_CHECKINS,
      attendanceCountInWindow: 10,
      hasActiveHighNegativeSignal: true,
    })
    expect(result.triggered).toBe(false)
  })

  it('all requirements met triggers an info-severity signal', () => {
    const result = evaluatePositiveConsistency({
      recentCheckins: STRONG_CHECKINS,
      attendanceCountInWindow: 6,
      hasActiveHighNegativeSignal: false,
    })
    expect(result.triggered).toBe(true)
    expect(result.severity).toBe('info')
  })

  it('one weak check-in in the window (not just the latest) breaks the streak — one good week is not enough', () => {
    const weakOne = { ...strongCheckin('c-weak', 7), nutrition_adherence_score: 20 }
    const result = evaluatePositiveConsistency({
      recentCheckins: [strongCheckin('c1', 0), weakOne, strongCheckin('c3', 14)],
      attendanceCountInWindow: 10,
      hasActiveHighNegativeSignal: false,
    })
    expect(result.triggered).toBe(false)
  })

  it('a workout_difficulty at either extreme (1 or 5) breaks eligibility, not just difficulty=1', () => {
    const tooEasy = { ...strongCheckin('c-easy', 7), workout_difficulty_raw: 5 }
    const result = evaluatePositiveConsistency({
      recentCheckins: [strongCheckin('c1', 0), tooEasy, strongCheckin('c3', 14)],
      attendanceCountInWindow: 10,
      hasActiveHighNegativeSignal: false,
    })
    expect(result.triggered).toBe(false)
  })
})

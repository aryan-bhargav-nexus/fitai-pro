import { describe, it, expect } from 'vitest'
import { evaluateAttendanceInactive } from '@/lib/signals/rules/attendanceInactive'
import { evaluateAttendanceDeclining } from '@/lib/signals/rules/attendanceDeclining'

const DAY_MS = 86400000
const NOW = new Date('2026-07-12T00:00:00Z')
const daysAgo = (n: number) => new Date(NOW.getTime() - n * DAY_MS).toISOString()

describe('evaluateAttendanceInactive', () => {
  it('a member with no active plan (still onboarding) never triggers', () => {
    const result = evaluateAttendanceInactive({
      lifecycleStatus: 'onboarding', lastApprovedCheckInAt: null, planGeneratedAt: null, now: NOW,
    })
    expect(result.triggered).toBe(false)
  })

  it('an archived member never triggers', () => {
    const result = evaluateAttendanceInactive({
      lifecycleStatus: 'archived', lastApprovedCheckInAt: daysAgo(30), planGeneratedAt: daysAgo(60), now: NOW,
    })
    expect(result.triggered).toBe(false)
  })

  it('9 days inactive does not trigger', () => {
    const result = evaluateAttendanceInactive({
      lifecycleStatus: 'active', lastApprovedCheckInAt: daysAgo(9), planGeneratedAt: daysAgo(40), now: NOW,
    })
    expect(result.triggered).toBe(false)
  })

  it('10 days inactive triggers medium', () => {
    const result = evaluateAttendanceInactive({
      lifecycleStatus: 'active', lastApprovedCheckInAt: daysAgo(10), planGeneratedAt: daysAgo(40), now: NOW,
    })
    expect(result.triggered).toBe(true)
    expect(result.severity).toBe('medium')
  })

  it('14 days inactive triggers high', () => {
    const result = evaluateAttendanceInactive({
      lifecycleStatus: 'active', lastApprovedCheckInAt: daysAgo(14), planGeneratedAt: daysAgo(40), now: NOW,
    })
    expect(result.severity).toBe('high')
  })

  it('a member who has never attended is measured from their plan-generation date', () => {
    const result = evaluateAttendanceInactive({
      lifecycleStatus: 'active', lastApprovedCheckInAt: null, planGeneratedAt: daysAgo(15), now: NOW,
    })
    expect(result.triggered).toBe(true)
    expect(result.severity).toBe('high')
  })

  it('recent attendance (0 days) does not trigger', () => {
    const result = evaluateAttendanceInactive({
      lifecycleStatus: 'active', lastApprovedCheckInAt: daysAgo(0), planGeneratedAt: daysAgo(40), now: NOW,
    })
    expect(result.triggered).toBe(false)
  })
})

describe('evaluateAttendanceDeclining', () => {
  it('insufficient history (previous < 4) never triggers', () => {
    const result = evaluateAttendanceDeclining({ lifecycleStatus: 'active', recentCount: 0, previousCount: 1, now: NOW })
    expect(result.triggered).toBe(false)
  })

  it('previous=1, recent=0 does not trigger despite a mathematical 100% decline — insufficient evidence', () => {
    const result = evaluateAttendanceDeclining({ lifecycleStatus: 'active', recentCount: 0, previousCount: 1, now: NOW })
    expect(result.triggered).toBe(false)
  })

  it('previous=5, recent=3 meets both the 40%+ ratio and 2+ absolute drop thresholds (at least = inclusive)', () => {
    const result = evaluateAttendanceDeclining({ lifecycleStatus: 'active', recentCount: 3, previousCount: 5, now: NOW })
    expect(result.triggered).toBe(true)
    expect(result.severity).toBe('medium')
  })

  it('a small decline that does not meet the ratio OR absolute threshold does not trigger', () => {
    // previous=4, recent=3: only a 25% drop and only 1 absolute — below both thresholds.
    const result = evaluateAttendanceDeclining({ lifecycleStatus: 'active', recentCount: 3, previousCount: 4, now: NOW })
    expect(result.triggered).toBe(false)
  })

  it('a meaningful 40%+ decline with a 2+ absolute drop triggers medium (never high)', () => {
    const result = evaluateAttendanceDeclining({ lifecycleStatus: 'active', recentCount: 2, previousCount: 6, now: NOW })
    expect(result.triggered).toBe(true)
    expect(result.severity).toBe('medium')
  })

  it('recovery (recent attendance back up) does not trigger', () => {
    const result = evaluateAttendanceDeclining({ lifecycleStatus: 'active', recentCount: 6, previousCount: 5, now: NOW })
    expect(result.triggered).toBe(false)
  })

  it('does not trigger for a member who is not lifecycle-active', () => {
    const result = evaluateAttendanceDeclining({ lifecycleStatus: 'onboarding', recentCount: 0, previousCount: 6, now: NOW })
    expect(result.triggered).toBe(false)
  })
})

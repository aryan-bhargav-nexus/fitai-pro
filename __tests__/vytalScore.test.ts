import { describe, it, expect } from 'vitest'
import { calculateVytalScore, computeVytalScore, type VytalScoreInputs } from '@/lib/services/score'
import { makeFakeSupabase, type FakeDB } from './testUtils'

// Session 2, Part 1 — Vytal Score repair. Session 1's audit found the
// workout and nutrition components were hardcoded to 0 for every member
// forever (not "missing data scored conservatively" — literally dead code),
// and that the actual weights used in the weighted sum didn't match the
// weights described in the comments above them. This tests the rewritten
// pure calculator: every component now reflects real data or is explicitly
// marked unavailable and excluded (never silently treated as a 0) from a
// renormalized weighted average.

function baseInputs(overrides: Partial<VytalScoreInputs> = {}): VytalScoreInputs {
  return {
    approvedCheckinsLast30d: 12, // full marks at daysAvailablePerWeek=3 (target ~12.9)
    daysAvailablePerWeek: 3,
    inbodyScoresChronological: [70, 75],
    workoutSessionsLast30d: [{ status: 'completed' }, { status: 'completed' }, { status: 'abandoned' }],
    nutritionAdherenceScoresRecent: [80, 90],
    completedCheckinsLast30d: 4,
    profileAgeDays: 30,
    ...overrides,
  }
}

describe('calculateVytalScore — complete data', () => {
  it('marks every component available when all data exists', () => {
    const result = calculateVytalScore(baseInputs())
    expect(result.available).toEqual({ attendance: true, progress: true, nutrition: true, workout: true, checkins: true })
    expect(result.total).not.toBeNull()
  })

  it('workout score reflects real completion rate, not a hardcoded 0', () => {
    const result = calculateVytalScore(baseInputs({ workoutSessionsLast30d: [{ status: 'completed' }, { status: 'completed' }, { status: 'completed' }, { status: 'abandoned' }] }))
    expect(result.workout).toBe(75) // 3 of 4 completed
  })

  it('nutrition score is the average of recent nutrition_adherence_score values, not a hardcoded 0', () => {
    const result = calculateVytalScore(baseInputs({ nutritionAdherenceScoresRecent: [60, 80, 100] }))
    expect(result.nutrition).toBe(80)
  })

  it('checkins score reflects consistency (4 completed in 30 days = full marks), not a duplicate of attendance', () => {
    const highAttendance = calculateVytalScore(baseInputs({ approvedCheckinsLast30d: 30, completedCheckinsLast30d: 1 }))
    expect(highAttendance.attendance).toBeGreaterThan(90)
    expect(highAttendance.checkins).toBeLessThan(50) // proves checkins is now independent of attendance
  })
})

describe('calculateVytalScore — missing-data policy', () => {
  it('a brand-new member with zero data anywhere still gets a deterministic, non-punitive result', () => {
    const result = calculateVytalScore({
      approvedCheckinsLast30d: 0,
      daysAvailablePerWeek: 3,
      inbodyScoresChronological: [],
      workoutSessionsLast30d: [],
      nutritionAdherenceScoresRecent: [],
      completedCheckinsLast30d: 0,
      profileAgeDays: 1,
    })
    expect(result.available.progress).toBe(false)
    expect(result.available.workout).toBe(false)
    expect(result.available.nutrition).toBe(false)
    expect(result.available.checkins).toBe(false) // too new to judge check-in consistency
    expect(result.available.attendance).toBe(true) // attendance is always judgeable
    // Total is driven ENTIRELY by attendance (0 real check-ins yet) since
    // every other component is excluded — not dragged down by three
    // phantom zeros the way the old hardcoded model would have done.
    expect(result.total).toBe(0)
  })

  it('an unavailable component never drags down a member who is otherwise doing well', () => {
    const noBcaYet = calculateVytalScore(baseInputs({ inbodyScoresChronological: [] }))
    expect(noBcaYet.available.progress).toBe(false)
    // Without BCA, the other 4 components (which are all strong in baseInputs)
    // should renormalize to a high total, not be capped by a phantom 0.
    expect(noBcaYet.total).toBeGreaterThan(70)
  })

  it('no workout sessions in the window is unavailable, not a 0 — distinct from having sessions that were all abandoned', () => {
    const noSessions = calculateVytalScore(baseInputs({ workoutSessionsLast30d: [] }))
    expect(noSessions.available.workout).toBe(false)

    const allAbandoned = calculateVytalScore(baseInputs({ workoutSessionsLast30d: [{ status: 'abandoned' }, { status: 'abandoned' }] }))
    expect(allAbandoned.available.workout).toBe(true)
    expect(allAbandoned.workout).toBe(0) // this IS a real, meaningful 0 — sessions were attempted and none completed
  })

  it('a member younger than the check-in grace period is not judged on check-in consistency yet', () => {
    const tooNew = calculateVytalScore(baseInputs({ profileAgeDays: 3, completedCheckinsLast30d: 0 }))
    expect(tooNew.available.checkins).toBe(false)

    const oldEnough = calculateVytalScore(baseInputs({ profileAgeDays: 7, completedCheckinsLast30d: 0 }))
    expect(oldEnough.available.checkins).toBe(true)
    expect(oldEnough.checkins).toBe(0) // real signal once judgeable
  })

  it('renormalizes weights correctly among exactly two available components', () => {
    // Only attendance (100) and workout (50) available; weights 0.30/0.25 renormalize to 0.30/0.55 and 0.25/0.55.
    const result = calculateVytalScore({
      approvedCheckinsLast30d: 100, // saturates attendance to 100
      daysAvailablePerWeek: 3,
      inbodyScoresChronological: [],
      workoutSessionsLast30d: [{ status: 'completed' }, { status: 'abandoned' }], // 50%
      nutritionAdherenceScoresRecent: [],
      completedCheckinsLast30d: 0,
      profileAgeDays: 1, // too new for checkins too
    })
    expect(result.attendance).toBe(100)
    expect(result.workout).toBe(50)
    expect(result.available).toMatchObject({ progress: false, nutrition: false, checkins: false, workout: true, attendance: true })
    // Expected: 100 * (0.30/0.55) + 50 * (0.25/0.55) = 54.545 + 22.727 = 77.27 -> rounds to 77
    expect(result.total).toBe(77)
  })
})

describe('calculateVytalScore — adherence extremes', () => {
  it('high adherence across every component produces a high total', () => {
    const result = calculateVytalScore(baseInputs({
      approvedCheckinsLast30d: 20,
      workoutSessionsLast30d: Array(10).fill({ status: 'completed' }),
      nutritionAdherenceScoresRecent: [100, 100, 100],
      completedCheckinsLast30d: 4,
      inbodyScoresChronological: [70, 90],
    }))
    expect(result.total).toBeGreaterThanOrEqual(90)
  })

  it('poor adherence across every component produces a low total', () => {
    const result = calculateVytalScore({
      approvedCheckinsLast30d: 0,
      daysAvailablePerWeek: 3,
      inbodyScoresChronological: [80, 60], // regression
      workoutSessionsLast30d: [{ status: 'abandoned' }, { status: 'abandoned' }, { status: 'abandoned' }],
      nutritionAdherenceScoresRecent: [10, 20],
      completedCheckinsLast30d: 0,
      profileAgeDays: 30,
    })
    expect(result.total).toBeLessThan(20)
  })
})

describe('calculateVytalScore — deterministic boundaries', () => {
  it('is a pure function: identical inputs always produce an identical result', () => {
    const inputs = baseInputs()
    const a = calculateVytalScore(inputs)
    const b = calculateVytalScore(inputs)
    expect(a).toEqual(b)
  })

  it('attendance never exceeds 100 even with far more check-ins than the target', () => {
    const result = calculateVytalScore(baseInputs({ approvedCheckinsLast30d: 500 }))
    expect(result.attendance).toBe(100)
  })

  it('checkins never exceeds 100 even with more than 4 completed in 30 days', () => {
    const result = calculateVytalScore(baseInputs({ completedCheckinsLast30d: 10 }))
    expect(result.checkins).toBe(100)
  })

  it('every component score is bounded within [0, 100]', () => {
    const result = calculateVytalScore(baseInputs({
      approvedCheckinsLast30d: 1000,
      nutritionAdherenceScoresRecent: [100, 100],
      completedCheckinsLast30d: 100,
      inbodyScoresChronological: [1, 1000], // extreme improvement ratio
    }))
    for (const key of ['attendance', 'progress', 'nutrition', 'workout', 'checkins'] as const) {
      expect(result[key]).toBeGreaterThanOrEqual(0)
      expect(result[key]).toBeLessThanOrEqual(100)
    }
  })

  it('a days_available of null falls back to a sensible default target (3/week) rather than crashing', () => {
    expect(() => calculateVytalScore(baseInputs({ daysAvailablePerWeek: null }))).not.toThrow()
  })
})

describe('computeVytalScore — Session 3, Part 8: a null/sanitized inbody_score is never coerced into a fabricated comparison', () => {
  function baseDb(): FakeDB {
    return {
      profiles: [{ id: 'member-1', days_available: 3, created_at: new Date(Date.now() - 60 * 86400000).toISOString() }],
      inbody_reports: [],
      attendance_logs: [],
      workout_sessions: [],
      weekly_checkins: [],
    }
  }

  it('a null first reading with a real later reading does NOT fabricate a huge decline — falls back to the single real score', async () => {
    const db = baseDb()
    // Sanity-bounded to null (e.g. a hallucinated extraction) followed by a genuine 65.
    db.inbody_reports.push(
      { member_id: 'member-1', inbody_score: null, created_at: '2026-01-01T00:00:00Z' },
      { member_id: 'member-1', inbody_score: 65, created_at: '2026-02-01T00:00:00Z' },
    )
    const supabase = makeFakeSupabase(db)
    const result = await computeVytalScore(supabase as any, 'member-1')
    // Old buggy behavior (?? 0) would compute ((65-0)/0)*100 undefined/Infinity
    // handling aside — the real bug was the OPPOSITE order (real first, null
    // last) producing a fabricated -100% "decline". Here: only one real data
    // point exists once the null is filtered out, so progress should read as
    // that single real score, not a manufactured trend.
    expect(result.progress).toBe(65)
  })

  it('a real first reading with a null LATEST reading does not fabricate a fake decline from a "0" that was never real', async () => {
    const db = baseDb()
    db.inbody_reports.push(
      { member_id: 'member-1', inbody_score: 70, created_at: '2026-01-01T00:00:00Z' },
      { member_id: 'member-1', inbody_score: null, created_at: '2026-02-01T00:00:00Z' }, // latest scan's score was sanitized to null
    )
    const supabase = makeFakeSupabase(db)
    const result = await computeVytalScore(supabase as any, 'member-1')
    // With the null filtered out entirely, only the 70 remains — a single
    // real data point, not a fabricated ((0-70)/70)*100 = -100% "decline".
    expect(result.progress).toBe(70)
    expect(result.available.progress).toBe(true)
  })

  it('every inbody_score being null behaves exactly like having zero BCA history (unavailable, not a phantom 0)', async () => {
    const db = baseDb()
    db.inbody_reports.push(
      { member_id: 'member-1', inbody_score: null, created_at: '2026-01-01T00:00:00Z' },
      { member_id: 'member-1', inbody_score: null, created_at: '2026-02-01T00:00:00Z' },
    )
    const supabase = makeFakeSupabase(db)
    const result = await computeVytalScore(supabase as any, 'member-1')
    expect(result.available.progress).toBe(false)
  })

  it('two real readings still compute a genuine improvement/decline comparison unaffected by the null-filtering fix', async () => {
    const db = baseDb()
    db.inbody_reports.push(
      { member_id: 'member-1', inbody_score: 50, created_at: '2026-01-01T00:00:00Z' },
      { member_id: 'member-1', inbody_score: 60, created_at: '2026-02-01T00:00:00Z' },
    )
    const supabase = makeFakeSupabase(db)
    const result = await computeVytalScore(supabase as any, 'member-1')
    expect(result.available.progress).toBe(true)
    expect(result.progress).toBeGreaterThan(50) // genuine improvement reflected
  })
})

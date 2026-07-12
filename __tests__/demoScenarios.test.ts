// Verifies that the exact demo scenario data seeded by
// app/api/seed-demo/route.ts produces exactly the expected signal — and no
// unexpected one — when run through the REAL, unmodified Phase 3 rule
// functions. This is TEST-VERIFIED evidence for the sales-demo readiness
// sprint's signal verification matrix; it does not require a live database
// (see the final report's "TEST VERIFIED vs DATABASE VERIFIED" distinction).

import { describe, it, expect } from 'vitest'
import { INTELLIGENCE_SCENARIOS, type DemoScenario } from '@/lib/demo/intelligenceScenarios'
import { normalizeScore } from '@/lib/checkins/normalize'
import { CORE_QUESTION_MAP } from '@/lib/checkins/questions'
import type { CheckinRow } from '@/lib/signals/rules/checkinStreakRule'
import { evaluateRecoveryConcern } from '@/lib/signals/rules/recoveryConcern'
import { evaluateHighSoreness } from '@/lib/signals/rules/highSoreness'
import { evaluateLowEnergy } from '@/lib/signals/rules/lowEnergy'
import { evaluateWorkoutTooDifficult } from '@/lib/signals/rules/workoutTooDifficult'
import { evaluateWorkoutTooEasy } from '@/lib/signals/rules/workoutTooEasy'
import { evaluateNutritionAdherenceLow } from '@/lib/signals/rules/nutritionAdherence'
import { evaluateAttendanceInactive } from '@/lib/signals/rules/attendanceInactive'
import { evaluateAttendanceDeclining } from '@/lib/signals/rules/attendanceDeclining'
import { evaluateBcaOverdue } from '@/lib/signals/rules/bcaOverdue'
import { evaluatePositiveConsistency } from '@/lib/signals/rules/positiveConsistency'

const DAY_MS = 24 * 60 * 60 * 1000
const NOW = new Date('2026-07-12T12:00:00Z')

function scenario(slug: string): DemoScenario {
  const s = INTELLIGENCE_SCENARIOS.find(x => x.emailSlug === slug)
  if (!s) throw new Error(`no demo scenario "${slug}"`)
  return s
}

function toCheckinRows(s: DemoScenario): CheckinRow[] {
  return [...s.checkins]
    .sort((a, b) => a.daysAgo - b.daysAgo) // ascending daysAgo = newest first
    .map((c, i) => ({
      id: `${s.emailSlug}-checkin-${i}`,
      completed_at: new Date(NOW.getTime() - c.daysAgo * DAY_MS).toISOString(),
      energy_score: normalizeScore(c.raw.energy, CORE_QUESTION_MAP.energy.direction),
      recovery_score: normalizeScore(c.raw.recovery, CORE_QUESTION_MAP.recovery.direction),
      soreness_score: normalizeScore(c.raw.soreness, CORE_QUESTION_MAP.soreness.direction),
      workout_difficulty_raw: c.raw.workout_difficulty,
      workout_difficulty_score: normalizeScore(c.raw.workout_difficulty, CORE_QUESTION_MAP.workout_difficulty.direction),
      nutrition_adherence_score: normalizeScore(c.raw.nutrition_adherence, CORE_QUESTION_MAP.nutrition_adherence.direction),
    }))
}

function attendanceStats(s: DemoScenario) {
  const recentCutoff = NOW.getTime() - 14 * DAY_MS
  const times = s.attendanceDaysAgo.map(d => NOW.getTime() - d * DAY_MS)
  const recentCount = times.filter(t => t >= recentCutoff).length
  const previousCount = times.filter(t => t < recentCutoff).length
  const lastApprovedCheckInAt = times.length ? new Date(Math.max(...times)).toISOString() : null
  return { recentCount, previousCount, lastApprovedCheckInAt }
}

function allCheckinRulesFalse(rows: CheckinRow[]) {
  expect(evaluateRecoveryConcern(rows).triggered).toBe(false)
  expect(evaluateHighSoreness(rows).triggered).toBe(false)
  expect(evaluateLowEnergy(rows).triggered).toBe(false)
  expect(evaluateWorkoutTooDifficult(rows).triggered).toBe(false)
  expect(evaluateWorkoutTooEasy(rows).triggered).toBe(false)
  expect(evaluateNutritionAdherenceLow(rows).triggered).toBe(false)
}

describe('demo scenario data has exactly 11 entries with distinct email slugs', () => {
  it('11 scenarios, unique slugs', () => {
    expect(INTELLIGENCE_SCENARIOS).toHaveLength(11)
    const slugs = INTELLIGENCE_SCENARIOS.map(s => s.emailSlug)
    expect(new Set(slugs).size).toBe(11)
  })
})

describe('1. recovery.concern demo scenario', () => {
  const rows = toCheckinRows(scenario('recovery'))
  it('triggers recovery.concern at medium and nothing else', () => {
    const result = evaluateRecoveryConcern(rows)
    expect(result.triggered).toBe(true)
    expect(result.severity).toBe('medium')
    expect(evaluateHighSoreness(rows).triggered).toBe(false)
    expect(evaluateLowEnergy(rows).triggered).toBe(false)
    expect(evaluateWorkoutTooDifficult(rows).triggered).toBe(false)
    expect(evaluateWorkoutTooEasy(rows).triggered).toBe(false)
    expect(evaluateNutritionAdherenceLow(rows).triggered).toBe(false)
  })
  it('does not qualify for positive consistency', () => {
    expect(evaluatePositiveConsistency({ recentCheckins: rows, attendanceCountInWindow: 3, hasActiveHighNegativeSignal: false }).triggered).toBe(false)
  })
})

describe('2. soreness.high demo scenario', () => {
  const rows = toCheckinRows(scenario('soreness'))
  it('triggers soreness.high at medium and nothing else', () => {
    const result = evaluateHighSoreness(rows)
    expect(result.triggered).toBe(true)
    expect(result.severity).toBe('medium')
    expect(evaluateRecoveryConcern(rows).triggered).toBe(false)
    expect(evaluateLowEnergy(rows).triggered).toBe(false)
    expect(evaluateWorkoutTooDifficult(rows).triggered).toBe(false)
    expect(evaluateWorkoutTooEasy(rows).triggered).toBe(false)
    expect(evaluateNutritionAdherenceLow(rows).triggered).toBe(false)
  })
})

describe('3. energy.low demo scenario', () => {
  const rows = toCheckinRows(scenario('energy'))
  it('triggers energy.low at medium and nothing else', () => {
    const result = evaluateLowEnergy(rows)
    expect(result.triggered).toBe(true)
    expect(result.severity).toBe('medium')
    expect(evaluateRecoveryConcern(rows).triggered).toBe(false)
    expect(evaluateHighSoreness(rows).triggered).toBe(false)
    expect(evaluateWorkoutTooDifficult(rows).triggered).toBe(false)
    expect(evaluateWorkoutTooEasy(rows).triggered).toBe(false)
    expect(evaluateNutritionAdherenceLow(rows).triggered).toBe(false)
  })
})

describe('4. workout.too_difficult demo scenario', () => {
  const rows = toCheckinRows(scenario('difficulty'))
  it('triggers workout.too_difficult at medium and nothing else', () => {
    const result = evaluateWorkoutTooDifficult(rows)
    expect(result.triggered).toBe(true)
    expect(result.severity).toBe('medium')
    expect(evaluateWorkoutTooEasy(rows).triggered).toBe(false)
    expect(evaluateRecoveryConcern(rows).triggered).toBe(false)
    expect(evaluateHighSoreness(rows).triggered).toBe(false)
    expect(evaluateLowEnergy(rows).triggered).toBe(false)
    expect(evaluateNutritionAdherenceLow(rows).triggered).toBe(false)
  })
})

describe('5. nutrition.adherence_low demo scenario', () => {
  const rows = toCheckinRows(scenario('nutrition'))
  it('triggers nutrition.adherence_low at medium and nothing else', () => {
    const result = evaluateNutritionAdherenceLow(rows)
    expect(result.triggered).toBe(true)
    expect(result.severity).toBe('medium')
    expect(evaluateRecoveryConcern(rows).triggered).toBe(false)
    expect(evaluateHighSoreness(rows).triggered).toBe(false)
    expect(evaluateLowEnergy(rows).triggered).toBe(false)
    expect(evaluateWorkoutTooDifficult(rows).triggered).toBe(false)
    expect(evaluateWorkoutTooEasy(rows).triggered).toBe(false)
  })
})

describe('6. attendance.inactive demo scenario', () => {
  it('has zero attendance and falls back to plan-generated date, triggering high', () => {
    const s = scenario('inactive')
    expect(s.attendanceDaysAgo).toHaveLength(0)
    const { lastApprovedCheckInAt } = attendanceStats(s)
    expect(lastApprovedCheckInAt).toBeNull()
    const result = evaluateAttendanceInactive({ lifecycleStatus: 'active', lastApprovedCheckInAt, planGeneratedAt: new Date(NOW.getTime() - 20 * DAY_MS).toISOString(), now: NOW })
    expect(result.triggered).toBe(true)
    expect(result.severity).toBe('high')
  })
})

describe('7. attendance.declining demo scenario', () => {
  it('triggers a medium decline and does not also trigger inactive', () => {
    const s = scenario('declining')
    const { recentCount, previousCount, lastApprovedCheckInAt } = attendanceStats(s)
    const decline = evaluateAttendanceDeclining({ lifecycleStatus: 'active', recentCount, previousCount, now: NOW })
    expect(decline.triggered).toBe(true)
    expect(decline.severity).toBe('medium')
    const inactive = evaluateAttendanceInactive({ lifecycleStatus: 'active', lastApprovedCheckInAt, planGeneratedAt: new Date(NOW.getTime() - 60 * DAY_MS).toISOString(), now: NOW })
    expect(inactive.triggered).toBe(false)
  })
})

describe('8. bca.reassessment_overdue demo scenario', () => {
  it('triggers medium (50 days) and never high', () => {
    const s = scenario('bca')
    const result = evaluateBcaOverdue({
      lifecycleStatus: 'active', latestInbodyReportId: 'ib-demo', latestInbodyDate: new Date(NOW.getTime() - s.inbodyDaysAgo * DAY_MS).toISOString(), now: NOW,
    })
    expect(result.triggered).toBe(true)
    expect(result.severity).toBe('medium')
  })
  it('baseline attendance does not trigger inactive or declining for this member', () => {
    const s = scenario('bca')
    const { recentCount, previousCount, lastApprovedCheckInAt } = attendanceStats(s)
    expect(evaluateAttendanceInactive({ lifecycleStatus: 'active', lastApprovedCheckInAt, planGeneratedAt: null, now: NOW }).triggered).toBe(false)
    expect(evaluateAttendanceDeclining({ lifecycleStatus: 'active', recentCount, previousCount, now: NOW }).triggered).toBe(false)
  })
})

describe('9. consistency.positive demo scenario', () => {
  it('triggers positive consistency and no negative signal', () => {
    const s = scenario('consistent')
    const rows = toCheckinRows(s)
    allCheckinRulesFalse(rows)
    const { recentCount, previousCount, lastApprovedCheckInAt } = attendanceStats(s)
    expect(evaluateAttendanceInactive({ lifecycleStatus: 'active', lastApprovedCheckInAt, planGeneratedAt: null, now: NOW }).triggered).toBe(false)
    expect(evaluateAttendanceDeclining({ lifecycleStatus: 'active', recentCount, previousCount, now: NOW }).triggered).toBe(false)
    const positive = evaluatePositiveConsistency({ recentCheckins: rows, attendanceCountInWindow: s.attendanceDaysAgo.length, hasActiveHighNegativeSignal: false })
    expect(positive.triggered).toBe(true)
    expect(positive.severity).toBe('info')
  })
})

describe('10. multi-signal high-priority demo scenario', () => {
  it('triggers exactly recovery.concern (high), soreness.high (medium) and energy.low (medium)', () => {
    const rows = toCheckinRows(scenario('multisignal'))
    const recovery = evaluateRecoveryConcern(rows)
    const soreness = evaluateHighSoreness(rows)
    const energy = evaluateLowEnergy(rows)
    expect(recovery.triggered).toBe(true)
    expect(recovery.severity).toBe('high')
    expect(soreness.triggered).toBe(true)
    expect(soreness.severity).toBe('medium')
    expect(energy.triggered).toBe(true)
    expect(energy.severity).toBe('medium')
    expect(evaluateWorkoutTooDifficult(rows).triggered).toBe(false)
    expect(evaluateWorkoutTooEasy(rows).triggered).toBe(false)
    expect(evaluateNutritionAdherenceLow(rows).triggered).toBe(false)
  })
  it('is correctly excluded from positive consistency (an active HIGH negative signal suppresses it)', () => {
    const rows = toCheckinRows(scenario('multisignal'))
    const s = scenario('multisignal')
    const positive = evaluatePositiveConsistency({ recentCheckins: rows, attendanceCountInWindow: s.attendanceDaysAgo.length, hasActiveHighNegativeSignal: true })
    expect(positive.triggered).toBe(false)
  })
})

describe('11. healthy / no-attention demo scenario', () => {
  it('triggers absolutely no signal in either direction', () => {
    const s = scenario('healthy')
    const rows = toCheckinRows(s)
    allCheckinRulesFalse(rows)
    const positive = evaluatePositiveConsistency({ recentCheckins: rows, attendanceCountInWindow: s.attendanceDaysAgo.length, hasActiveHighNegativeSignal: false })
    expect(positive.triggered).toBe(false) // only 2 check-ins, below CONSISTENCY_MIN_CHECKINS
    const { recentCount, previousCount, lastApprovedCheckInAt } = attendanceStats(s)
    expect(evaluateAttendanceInactive({ lifecycleStatus: 'active', lastApprovedCheckInAt, planGeneratedAt: null, now: NOW }).triggered).toBe(false)
    expect(evaluateAttendanceDeclining({ lifecycleStatus: 'active', recentCount, previousCount, now: NOW }).triggered).toBe(false)
  })
})

describe('cross-scenario: none of the single-negative-signal scenarios accidentally trip attendance or BCA signals', () => {
  it.each(['recovery', 'soreness', 'energy', 'difficulty', 'nutrition'])('%s scenario has safe baseline attendance', slug => {
    const s = scenario(slug)
    const { recentCount, previousCount, lastApprovedCheckInAt } = attendanceStats(s)
    expect(evaluateAttendanceInactive({ lifecycleStatus: 'active', lastApprovedCheckInAt, planGeneratedAt: null, now: NOW }).triggered).toBe(false)
    expect(evaluateAttendanceDeclining({ lifecycleStatus: 'active', recentCount, previousCount, now: NOW }).triggered).toBe(false)
    expect(evaluateBcaOverdue({ lifecycleStatus: 'active', latestInbodyReportId: 'ib', latestInbodyDate: new Date(NOW.getTime() - s.inbodyDaysAgo * DAY_MS).toISOString(), now: NOW }).triggered).toBe(false)
  })
})

import { describe, it, expect } from 'vitest'
import { SIGNAL_TYPES, type SignalType } from '@/lib/signals/types'
import type { SignalSummary } from '@/lib/intelligence/types'
import {
  aggregateMemberSignals, calculateMemberPriority, determinePriorityLevel,
  selectPrimarySignal, selectRecommendedActions, formatSignalEvidence, type MemberScopedSignal,
} from '@/lib/intelligence/prioritization'
import { RECOMMENDED_ACTIONS, SEVERITY_POINTS, UNREVIEWED_BONUS, ALREADY_HANDLED_PENALTY, ESCALATED_BONUS } from '@/lib/intelligence/config'

const OLD = '2020-01-01T00:00:00Z'
const NOW = new Date('2020-06-01T00:00:00Z')

let seq = 0
function sig(overrides: Partial<SignalSummary> & { signalType: SignalType }): SignalSummary {
  seq++
  return {
    id: `sig-${seq}`,
    severity: 'medium',
    confidence: null,
    firstDetectedAt: OLD,
    lastDetectedAt: OLD,
    detectionCount: 1,
    metadata: {},
    ...overrides,
  }
}

describe('calculateMemberPriority', () => {
  it('one HIGH signal', () => {
    const score = calculateMemberPriority({ negativeSignals: [sig({ signalType: 'recovery.concern', severity: 'high' })], workflowStatus: 'unreviewed', escalated: false, now: NOW })
    expect(score).toBe(SEVERITY_POINTS.high + UNREVIEWED_BONUS)
  })

  it('multiple MEDIUM signals add a multi-signal bonus', () => {
    const signals = [
      sig({ signalType: 'recovery.concern', severity: 'medium' }),
      sig({ signalType: 'soreness.high', severity: 'medium' }),
      sig({ signalType: 'energy.low', severity: 'medium' }),
    ]
    const score = calculateMemberPriority({ negativeSignals: signals, workflowStatus: 'unreviewed', escalated: false, now: NOW })
    expect(score).toBe(SEVERITY_POINTS.medium + 2 * 10 + UNREVIEWED_BONUS)
  })

  it('HIGH + MEDIUM uses the highest severity for the base score', () => {
    const signals = [sig({ signalType: 'recovery.concern', severity: 'high' }), sig({ signalType: 'soreness.high', severity: 'medium' })]
    const score = calculateMemberPriority({ negativeSignals: signals, workflowStatus: 'unreviewed', escalated: false, now: NOW })
    expect(score).toBe(SEVERITY_POINTS.high + 1 * 10 + UNREVIEWED_BONUS)
  })

  it('LOW only', () => {
    const score = calculateMemberPriority({ negativeSignals: [sig({ signalType: 'bca.reassessment_overdue', severity: 'low' })], workflowStatus: 'unreviewed', escalated: false, now: NOW })
    expect(score).toBe(SEVERITY_POINTS.low + UNREVIEWED_BONUS)
  })

  it('positive only (no negative signals) always scores zero', () => {
    const score = calculateMemberPriority({ negativeSignals: [], workflowStatus: 'unreviewed', escalated: false, now: NOW })
    expect(score).toBe(0)
  })

  it('an info-severity signal mixed in contributes zero points to the base score', () => {
    const signals = [sig({ signalType: 'consistency.positive', severity: 'info' })]
    const score = calculateMemberPriority({ negativeSignals: signals, workflowStatus: 'unreviewed', escalated: false, now: NOW })
    expect(score).toBe(SEVERITY_POINTS.info + UNREVIEWED_BONUS)
  })

  it('escalation adds the escalated bonus', () => {
    const score = calculateMemberPriority({ negativeSignals: [sig({ signalType: 'recovery.concern', severity: 'medium' })], workflowStatus: 'unreviewed', escalated: true, now: NOW })
    expect(score).toBe(SEVERITY_POINTS.medium + UNREVIEWED_BONUS + ESCALATED_BONUS)
  })

  it('a new signal (detected within the last 48h) adds the new-signal bonus', () => {
    const recent = new Date(NOW.getTime() - 60 * 60 * 1000).toISOString() // 1h ago
    const score = calculateMemberPriority({ negativeSignals: [sig({ signalType: 'recovery.concern', severity: 'medium', firstDetectedAt: recent })], workflowStatus: 'unreviewed', escalated: false, now: NOW })
    expect(score).toBeGreaterThan(SEVERITY_POINTS.medium + UNREVIEWED_BONUS)
  })

  it('an already-acknowledged item is penalized relative to unreviewed, never below zero', () => {
    const score = calculateMemberPriority({ negativeSignals: [sig({ signalType: 'bca.reassessment_overdue', severity: 'low' })], workflowStatus: 'acknowledged', escalated: false, now: NOW })
    expect(score).toBe(Math.max(SEVERITY_POINTS.low + ALREADY_HANDLED_PENALTY, 0))
    expect(score).toBeGreaterThanOrEqual(0)
  })
})

describe('determinePriorityLevel', () => {
  it('maps score thresholds to levels', () => {
    expect(determinePriorityLevel(80, true)).toBe('urgent')
    expect(determinePriorityLevel(50, true)).toBe('high')
    expect(determinePriorityLevel(25, true)).toBe('medium')
    expect(determinePriorityLevel(5, true)).toBe('low')
  })

  it('a member with no active negative signal is always positive', () => {
    expect(determinePriorityLevel(0, false)).toBe('positive')
  })
})

describe('selectPrimarySignal', () => {
  it('highest severity wins', () => {
    const medium = sig({ signalType: 'soreness.high', severity: 'medium' })
    const high = sig({ signalType: 'recovery.concern', severity: 'high' })
    expect(selectPrimarySignal([medium, high])?.id).toBe(high.id)
  })

  it('escalation wins a same-severity tie', () => {
    const a = sig({ signalType: 'recovery.concern', severity: 'medium', lastDetectedAt: OLD })
    const b = sig({ signalType: 'soreness.high', severity: 'medium', lastDetectedAt: OLD })
    expect(selectPrimarySignal([a, b], new Set([b.id]))?.id).toBe(b.id)
  })

  it('recency wins the next tie', () => {
    const older = sig({ signalType: 'recovery.concern', severity: 'medium', lastDetectedAt: '2020-01-01T00:00:00Z' })
    const newer = sig({ signalType: 'soreness.high', severity: 'medium', lastDetectedAt: '2020-02-01T00:00:00Z' })
    expect(selectPrimarySignal([older, newer])?.id).toBe(newer.id)
  })

  it('stable signal-type ordering is the final tie-breaker', () => {
    const energy = sig({ signalType: 'energy.low', severity: 'medium', lastDetectedAt: OLD })
    const recovery = sig({ signalType: 'recovery.concern', severity: 'medium', lastDetectedAt: OLD })
    // recovery.concern precedes energy.low in NEGATIVE_SIGNAL_TYPE_ORDER
    expect(selectPrimarySignal([energy, recovery])?.id).toBe(recovery.id)
  })

  it('returns null for an empty list', () => {
    expect(selectPrimarySignal([])).toBeNull()
  })
})

describe('selectRecommendedActions', () => {
  it('produces the exact mapping for all 10 approved signal types', () => {
    for (const type of SIGNAL_TYPES) {
      expect(RECOMMENDED_ACTIONS[type]).toBeTruthy()
    }
    expect(RECOMMENDED_ACTIONS['recovery.concern']).toBe('Review recent training load and speak with the member about recovery.')
    expect(RECOMMENDED_ACTIONS['attendance.inactive']).toBe('Contact the member and check what is preventing gym attendance.')
    expect(RECOMMENDED_ACTIONS['bca.reassessment_overdue']).toBe('Schedule a new body-composition assessment.')
  })

  it('caps at 1 primary + 2 secondary even with many active signals', () => {
    const primary = sig({ signalType: 'recovery.concern', severity: 'high' })
    const others = (['soreness.high', 'energy.low', 'workout.too_difficult', 'nutrition.adherence_low'] as SignalType[])
      .map(t => sig({ signalType: t, severity: 'medium' }))
    const actions = selectRecommendedActions(primary, [primary, ...others])
    expect(actions).toHaveLength(3)
    expect(actions[0].signalType).toBe('recovery.concern')
  })
})

describe('formatSignalEvidence', () => {
  it('formats each signal type deterministically', () => {
    const cases: [SignalType, Record<string, unknown>, string][] = [
      ['recovery.concern', { poorCount: 2, windowSize: 3 }, 'Poor recovery reported in 2 of the last 3 weekly check-ins.'],
      ['soreness.high', { poorCount: 3, windowSize: 3 }, 'High soreness reported in 3 of the last 3 weekly check-ins.'],
      ['energy.low', { poorCount: 2, windowSize: 3 }, 'Low energy reported in 2 of the last 3 weekly check-ins.'],
      ['workout.too_difficult', { poorCount: 2, windowSize: 3 }, 'Workout reported as far too difficult in 2 of the last 3 weekly check-ins.'],
      ['workout.too_easy', { poorCount: 2, windowSize: 3 }, 'Workout reported as too easy in 2 of the last 3 weekly check-ins.'],
      ['nutrition.adherence_low', { poorCount: 2, windowSize: 3 }, 'Difficulty following the nutrition plan reported in 2 of the last 3 weekly check-ins.'],
      ['attendance.inactive', { daysInactive: 16 }, 'No approved attendance recorded for 16 days.'],
      ['attendance.declining', { previousCount: 7, recentCount: 3 }, 'Attendance decreased from 7 visits to 3 visits compared with the previous 14-day period.'],
      ['bca.reassessment_overdue', { daysSince: 47 }, 'Last BCA assessment was 47 days ago.'],
      ['consistency.positive', { checkinsConsidered: 4 }, 'Strong, consistent check-ins and attendance over the last 4 weekly check-ins.'],
    ]
    for (const [signalType, metadata, expected] of cases) {
      expect(formatSignalEvidence(sig({ signalType, metadata }))).toBe(expected)
    }
  })
})

describe('aggregateMemberSignals', () => {
  it('groups multiple signals for the same member into one item', () => {
    const signals: MemberScopedSignal[] = [
      { ...sig({ signalType: 'recovery.concern' }), memberId: 'member-1' },
      { ...sig({ signalType: 'soreness.high' }), memberId: 'member-1' },
    ]
    const groups = aggregateMemberSignals(signals)
    expect(groups).toHaveLength(1)
    expect(groups[0].signals).toHaveLength(2)
  })

  it('does not create duplicate cards for different members', () => {
    const signals: MemberScopedSignal[] = [
      { ...sig({ signalType: 'recovery.concern' }), memberId: 'member-1' },
      { ...sig({ signalType: 'soreness.high' }), memberId: 'member-2' },
    ]
    const groups = aggregateMemberSignals(signals)
    expect(groups.map(g => g.memberId).sort()).toEqual(['member-1', 'member-2'])
  })
})

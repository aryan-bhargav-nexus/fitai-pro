import { describe, it, expect } from 'vitest'
import { evaluateBcaOverdue } from '@/lib/signals/rules/bcaOverdue'

const DAY_MS = 86400000
const NOW = new Date('2026-07-12T00:00:00Z')
const daysAgo = (n: number) => new Date(NOW.getTime() - n * DAY_MS).toISOString()

describe('evaluateBcaOverdue', () => {
  it('no BCA on file never triggers', () => {
    const result = evaluateBcaOverdue({ lifecycleStatus: 'active', latestInbodyReportId: null, latestInbodyDate: null, now: NOW })
    expect(result.triggered).toBe(false)
  })

  it('an inactive/onboarding member never triggers regardless of BCA age', () => {
    const result = evaluateBcaOverdue({ lifecycleStatus: 'onboarding', latestInbodyReportId: 'ib-1', latestInbodyDate: daysAgo(90), now: NOW })
    expect(result.triggered).toBe(false)
  })

  it('29 days since last BCA does not trigger', () => {
    const result = evaluateBcaOverdue({ lifecycleStatus: 'active', latestInbodyReportId: 'ib-1', latestInbodyDate: daysAgo(29), now: NOW })
    expect(result.triggered).toBe(false)
  })

  it('30 days triggers low', () => {
    const result = evaluateBcaOverdue({ lifecycleStatus: 'active', latestInbodyReportId: 'ib-1', latestInbodyDate: daysAgo(30), now: NOW })
    expect(result.triggered).toBe(true)
    expect(result.severity).toBe('low')
  })

  it('45 days triggers medium', () => {
    const result = evaluateBcaOverdue({ lifecycleStatus: 'active', latestInbodyReportId: 'ib-1', latestInbodyDate: daysAgo(45), now: NOW })
    expect(result.severity).toBe('medium')
  })

  it('never classifies as high, even far overdue', () => {
    const result = evaluateBcaOverdue({ lifecycleStatus: 'active', latestInbodyReportId: 'ib-1', latestInbodyDate: daysAgo(200), now: NOW })
    expect(result.severity).not.toBe('high')
    expect(result.severity).toBe('medium')
  })

  it('evidence references the inbody_reports row', () => {
    const result = evaluateBcaOverdue({ lifecycleStatus: 'active', latestInbodyReportId: 'ib-42', latestInbodyDate: daysAgo(30), now: NOW })
    expect(result.evidence[0].sourceType).toBe('inbody_report')
    expect(result.evidence[0].sourceId).toBe('ib-42')
  })
})

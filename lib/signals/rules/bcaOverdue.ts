import type { RuleResult } from '../types'
import { NOT_TRIGGERED } from '../types'
import { BCA_OVERDUE_LOW_DAYS, BCA_OVERDUE_MEDIUM_DAYS } from '../config'

const DAY_MS = 24 * 60 * 60 * 1000

export interface BcaOverdueInput {
  lifecycleStatus: string
  latestInbodyReportId: string | null
  latestInbodyDate: string | null
  now?: Date
}

// Never HIGH severity, per the explicit instruction — a BCA reminder is a
// scheduling nudge, not an urgent finding.
export function evaluateBcaOverdue(input: BcaOverdueInput): RuleResult {
  if (input.lifecycleStatus !== 'active') return NOT_TRIGGERED
  if (!input.latestInbodyReportId || !input.latestInbodyDate) return NOT_TRIGGERED // no BCA yet — a different (out-of-scope) concept

  const now = input.now ?? new Date()
  const daysSince = Math.floor((now.getTime() - new Date(input.latestInbodyDate).getTime()) / DAY_MS)

  if (daysSince < BCA_OVERDUE_LOW_DAYS) return NOT_TRIGGERED

  const severity = daysSince >= BCA_OVERDUE_MEDIUM_DAYS ? 'medium' : 'low'

  return {
    triggered: true,
    severity,
    confidence: null,
    evidence: [{
      sourceType: 'inbody_report',
      sourceId: input.latestInbodyReportId,
      evidenceType: 'days_since_bca',
      observedAt: now.toISOString(),
      evidenceData: { daysSince, latestBcaDate: input.latestInbodyDate, thresholdDays: BCA_OVERDUE_LOW_DAYS },
    }],
    metadata: { daysSince },
  }
}

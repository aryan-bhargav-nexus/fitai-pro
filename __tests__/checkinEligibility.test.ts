import { describe, it, expect } from 'vitest'
import { computeEligibility } from '@/lib/checkins/eligibility'

describe('computeEligibility', () => {
  it('a member with no plan yet is never eligible', () => {
    const result = computeEligibility({ lastPlanGeneratedAt: null, lastCheckinAt: null, now: new Date('2026-06-01') })
    expect(result.eligible).toBe(false)
    expect(result.nextDueAt).toBeNull()
  })

  it('a new member is not eligible before 7 days after their plan was generated', () => {
    const result = computeEligibility({
      lastPlanGeneratedAt: '2026-06-01T00:00:00Z',
      lastCheckinAt: null,
      now: new Date('2026-06-05T00:00:00Z'), // 4 days later
    })
    expect(result.eligible).toBe(false)
    expect(result.firstEligibleAt).toBe('2026-06-08T00:00:00.000Z')
  })

  it('becomes eligible exactly 7 days after plan generation for a brand-new member', () => {
    const result = computeEligibility({
      lastPlanGeneratedAt: '2026-06-01T00:00:00Z',
      lastCheckinAt: null,
      now: new Date('2026-06-08T00:00:00Z'),
    })
    expect(result.eligible).toBe(true)
  })

  it('a completed check-in resets eligibility to 7 days from THAT completion, not the original plan date', () => {
    const result = computeEligibility({
      lastPlanGeneratedAt: '2026-06-01T00:00:00Z',
      lastCheckinAt: '2026-06-10T00:00:00Z',
      now: new Date('2026-06-12T00:00:00Z'), // only 2 days after the check-in
    })
    expect(result.eligible).toBe(false)
    expect(result.nextDueAt).toBe('2026-06-17T00:00:00.000Z')
  })

  it('a missed check-in simply remains available — eligibility does not expire or compound', () => {
    const result = computeEligibility({
      lastPlanGeneratedAt: '2026-06-01T00:00:00Z',
      lastCheckinAt: '2026-06-10T00:00:00Z',
      now: new Date('2026-07-15T00:00:00Z'), // over a month later, several missed weeks
    })
    expect(result.eligible).toBe(true)
    // Still a single, well-defined due date — not an accumulating count of "missed" cycles.
    expect(result.nextDueAt).toBe('2026-06-17T00:00:00.000Z')
  })

  it('is computed in UTC instants, not local calendar days', () => {
    const result = computeEligibility({
      lastPlanGeneratedAt: '2026-06-01T23:00:00Z',
      lastCheckinAt: null,
      now: new Date('2026-06-08T22:59:59Z'), // one second short of exactly 7 days
    })
    expect(result.eligible).toBe(false)
  })
})

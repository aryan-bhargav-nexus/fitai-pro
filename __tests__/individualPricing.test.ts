import { describe, it, expect } from 'vitest'
import { getPlan, isPlanPurchasable } from '@/lib/billing/plans'

// Phase 6 Part 2 — the authoritative, reconciled Individual pricing/entitlement
// numbers. These must never silently drift from what the Phase 5 marketing
// page and this file both claim.
describe('Individual pricing reconciliation — Phase 6 Part 2', () => {
  it('Starter: ₹399/mo, 2 BCA/mo, 0 regenerations/mo', () => {
    const plan = getPlan('individual_solo')!
    expect(plan.priceInr).toBe(399)
    expect(plan.bcaPerMonth).toBe(2)
    expect(plan.regenerationsPerMonth).toBe(0)
    expect(isPlanPurchasable(plan)).toBe(true)
  })

  it('Pro: ₹699/mo, 2 BCA/mo, 3 regenerations/mo', () => {
    const plan = getPlan('individual_pro')!
    expect(plan.priceInr).toBe(699)
    expect(plan.bcaPerMonth).toBe(2)
    expect(plan.regenerationsPerMonth).toBe(3)
    expect(plan.highlight).toBe(true)
  })

  it('Elite: ₹999/mo, 4 BCA/mo, 6 regenerations/mo', () => {
    const plan = getPlan('individual_elite')!
    expect(plan.priceInr).toBe(999)
    expect(plan.bcaPerMonth).toBe(4)
    expect(plan.regenerationsPerMonth).toBe(6)
  })

  it('no Individual tier defines the old combined scansPerMonth field', () => {
    for (const key of ['individual_solo', 'individual_pro', 'individual_elite']) {
      expect((getPlan(key) as { scansPerMonth?: number }).scansPerMonth).toBeUndefined()
    }
  })
})

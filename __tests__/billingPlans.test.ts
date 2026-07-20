import { describe, it, expect } from 'vitest'
import { BILLING_PLANS, getPlan, plansForAudience, isPlanPurchasable, paymentsEnabledFor } from '@/lib/billing/plans'

describe('Phase 5 Part 7/9 — Personal Trainer tiers', () => {
  it('offers exactly three trainer tiers, at 10/15/20 client caps', () => {
    const trainerPlans = plansForAudience('trainer')
    expect(trainerPlans.map(p => p.memberCap).sort((a, b) => a - b)).toEqual([10, 15, 20])
  })

  it('keeps the Starter (10) and Pro (15) tiers at their pre-existing, non-provisional prices', () => {
    const starter = getPlan('trainer_10')
    const pro = getPlan('trainer_15')
    expect(starter).toMatchObject({ priceInr: 1799, memberCap: 10 })
    expect(starter?.provisionalPricing).toBeFalsy()
    expect(pro).toMatchObject({ priceInr: 2599, memberCap: 15, highlight: true })
    expect(pro?.provisionalPricing).toBeFalsy()
  })

  it('flags the new Elite (20) tier as provisional pricing — not cost-audited', () => {
    const elite = getPlan('trainer_20')
    expect(elite).toMatchObject({ memberCap: 20 })
    expect(elite?.provisionalPricing).toBe(true)
  })

  it('no longer offers the old 5-client tier', () => {
    expect(getPlan('trainer_5')).toBeUndefined()
  })
})

describe('isPlanPurchasable', () => {
  it('is true for a non-provisional plan on a paid-enabled audience', () => {
    const plan = getPlan('trainer_15')!
    expect(isPlanPurchasable(plan)).toBe(true)
  })

  it('is false for a provisional-pricing plan, even though its audience accepts payments', () => {
    const plan = getPlan('trainer_20')!
    expect(paymentsEnabledFor(plan.audience)).toBe(true) // audience-level gate is open...
    expect(isPlanPurchasable(plan)).toBe(false) // ...but plan-level gate still blocks it
  })

  it('is false for any plan on an audience without online payments (e.g. gym)', () => {
    const gymPlan = BILLING_PLANS.find(p => p.audience === 'gym')!
    expect(isPlanPurchasable(gymPlan)).toBe(false)
  })
})

import { describe, it, expect } from 'vitest'
import { BILLING_PLANS, getPlan, plansForAudience, isPlanPurchasable, canPurchaseAudiencePlan } from '@/lib/billing/plans'

describe('Phase 6.5 — Personal Trainer tiers, all three launched', () => {
  it('offers exactly three trainer tiers, at 10/15/20 client caps', () => {
    const trainerPlans = plansForAudience('trainer')
    expect(trainerPlans.map(p => p.memberCap).sort((a, b) => a - b)).toEqual([10, 15, 20])
  })

  it('Starter/Pro/Elite all have their founder-approved launch prices, none provisional', () => {
    const starter = getPlan('trainer_10')
    const pro = getPlan('trainer_15')
    const elite = getPlan('trainer_20')
    expect(starter).toMatchObject({ priceInr: 1799, memberCap: 10 })
    expect(pro).toMatchObject({ priceInr: 2599, memberCap: 15, highlight: true })
    expect(elite).toMatchObject({ priceInr: 3299, memberCap: 20 })
    expect(starter?.provisionalPricing).toBeFalsy()
    expect(pro?.provisionalPricing).toBeFalsy()
    expect(elite?.provisionalPricing).toBeFalsy()
  })

  it('no longer offers the old 5-client tier', () => {
    expect(getPlan('trainer_5')).toBeUndefined()
  })
})

describe('isPlanPurchasable', () => {
  it('is true for every Trainer tier, including Elite, now that pricing is founder-approved', () => {
    expect(isPlanPurchasable(getPlan('trainer_10')!)).toBe(true)
    expect(isPlanPurchasable(getPlan('trainer_15')!)).toBe(true)
    expect(isPlanPurchasable(getPlan('trainer_20')!)).toBe(true)
  })

  it('is false for any plan on an audience without online payments (e.g. gym)', () => {
    const gymPlan = BILLING_PLANS.find(p => p.audience === 'gym')!
    expect(isPlanPurchasable(gymPlan)).toBe(false)
  })
})

describe('canPurchaseAudiencePlan — Phase 6.5 cross-audience checkout isolation', () => {
  it('a Trainer-audience profile cannot buy an Individual plan', () => {
    expect(canPurchaseAudiencePlan('individual', 'trainer')).toBe(false)
  })

  it('a Gym-audience profile cannot buy an Individual plan', () => {
    expect(canPurchaseAudiencePlan('individual', 'gym')).toBe(false)
  })

  it('an Individual-audience profile can buy an Individual plan', () => {
    expect(canPurchaseAudiencePlan('individual', 'individual')).toBe(true)
  })

  it('a missing/null profile audience cannot buy an Individual plan', () => {
    expect(canPurchaseAudiencePlan('individual', null)).toBe(false)
    expect(canPurchaseAudiencePlan('individual', undefined)).toBe(false)
  })

  it('org plans (trainer/gym/academy) are not gated by this check — the route enforces org ownership separately', () => {
    expect(canPurchaseAudiencePlan('trainer', 'individual')).toBe(true)
    expect(canPurchaseAudiencePlan('gym', 'trainer')).toBe(true)
  })
})

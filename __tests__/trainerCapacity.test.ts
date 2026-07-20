import { describe, it, expect } from 'vitest'
import { checkTrainerCapacity } from '@/lib/trainerCapacity'
import { getPlan, isPlanPurchasable } from '@/lib/billing/plans'

describe('checkTrainerCapacity — mirrors create-member/route.ts enforcement', () => {
  it('Starter (cap 10): 10 existing clients allows the 10th add, 11th is rejected', () => {
    // "used" here means the count BEFORE this add — matches the real route's
    // `count >= cap` check, evaluated before the new row is inserted.
    expect(checkTrainerCapacity(9, 10).allowed).toBe(true) // adding the 10th client
    expect(checkTrainerCapacity(10, 10).allowed).toBe(false) // adding an 11th is rejected
  })

  it('Pro (cap 15): 15th add allowed, 16th rejected', () => {
    expect(checkTrainerCapacity(14, 15).allowed).toBe(true)
    expect(checkTrainerCapacity(15, 15).allowed).toBe(false)
  })

  it('Elite (cap 20): 20th add allowed, 21st rejected', () => {
    expect(checkTrainerCapacity(19, 20).allowed).toBe(true)
    expect(checkTrainerCapacity(20, 20).allowed).toBe(false)
  })

  it('returns an honest, plan-specific message on rejection', () => {
    const result = checkTrainerCapacity(20, 20, 'clients')
    expect(result.allowed).toBe(false)
    expect(result.message).toContain('20 clients')
  })

  it('a null cap (no plan on file) is never blocking', () => {
    expect(checkTrainerCapacity(500, null).allowed).toBe(true)
  })
})

describe('Trainer plans — Phase 6.5 launch (all three active, no provisional gate)', () => {
  it('Starter/Pro/Elite have the correct client caps', () => {
    expect(getPlan('trainer_10')?.memberCap).toBe(10)
    expect(getPlan('trainer_15')?.memberCap).toBe(15)
    expect(getPlan('trainer_20')?.memberCap).toBe(20)
  })

  it('Starter/Pro/Elite have the correct launch prices', () => {
    expect(getPlan('trainer_10')?.priceInr).toBe(1799)
    expect(getPlan('trainer_15')?.priceInr).toBe(2599)
    expect(getPlan('trainer_20')?.priceInr).toBe(3299)
  })

  it('no Trainer tier is marked provisionalPricing anymore — Elite is a real launch plan', () => {
    expect(getPlan('trainer_10')?.provisionalPricing).toBeFalsy()
    expect(getPlan('trainer_15')?.provisionalPricing).toBeFalsy()
    expect(getPlan('trainer_20')?.provisionalPricing).toBeFalsy()
  })

  it('Elite is purchasable at the audience/plan-gate level (a missing Razorpay mapping is a separate, real infra check, not this gate)', () => {
    const elite = getPlan('trainer_20')!
    expect(isPlanPurchasable(elite)).toBe(true)
  })
})

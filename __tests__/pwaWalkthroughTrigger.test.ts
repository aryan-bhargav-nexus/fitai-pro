import { describe, it, expect } from 'vitest'
import { shouldShowPwaWalkthrough } from '@/lib/individual/pwaWalkthrough'

describe('shouldShowPwaWalkthrough — Phase 5 Part 9 / Phase 6 Part 19 trigger boundary', () => {
  it('does not show before onboarding is complete, even if entitlement is active', () => {
    expect(shouldShowPwaWalkthrough({ onboardingComplete: false, entitlementActive: true }, false)).toBe(false)
  })

  it('does not show before trial/paid entitlement is active, even if onboarding is complete', () => {
    expect(shouldShowPwaWalkthrough({ onboardingComplete: true, entitlementActive: false }, false)).toBe(false)
  })

  it('shows once onboarding is complete AND entitlement is active, and it has never been seen', () => {
    expect(shouldShowPwaWalkthrough({ onboardingComplete: true, entitlementActive: true }, false)).toBe(true)
  })

  it('never shows again once marked seen, regardless of eligibility', () => {
    expect(shouldShowPwaWalkthrough({ onboardingComplete: true, entitlementActive: true }, true)).toBe(false)
  })
})

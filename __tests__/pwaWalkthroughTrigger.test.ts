import { describe, it, expect } from 'vitest'
import { shouldShowPwaWalkthrough } from '@/lib/individual/pwaWalkthrough'

describe('shouldShowPwaWalkthrough — Phase 5 Part 9 trigger boundary', () => {
  it('does not show before onboarding is complete', () => {
    expect(shouldShowPwaWalkthrough({ onboarding_complete: false }, false)).toBe(false)
  })

  it('shows once onboarding is complete and it has never been seen', () => {
    expect(shouldShowPwaWalkthrough({ onboarding_complete: true }, false)).toBe(true)
  })

  it('never shows again once marked seen, regardless of onboarding state', () => {
    expect(shouldShowPwaWalkthrough({ onboarding_complete: true }, true)).toBe(false)
  })

  it('treats a missing onboarding_complete field as not eligible, not as a crash', () => {
    expect(shouldShowPwaWalkthrough({}, false)).toBe(false)
  })
})

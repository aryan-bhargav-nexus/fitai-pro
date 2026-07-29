import { describe, it, expect } from 'vitest'
import { resolveInitialTier } from '@/lib/individual/tierSelection'

const VALID = ['individual_solo', 'individual_pro', 'individual_elite']

describe('resolveInitialTier — launch-phase plan-selection persistence', () => {
  it('prefers a valid URL param over a stored value', () => {
    expect(resolveInitialTier('individual_elite', 'individual_solo', VALID, 'individual_pro')).toBe('individual_elite')
  })

  it('falls back to the stored value when there is no URL param', () => {
    expect(resolveInitialTier(null, 'individual_solo', VALID, 'individual_pro')).toBe('individual_solo')
  })

  it('falls back to the default when neither is present', () => {
    expect(resolveInitialTier(null, null, VALID, 'individual_pro')).toBe('individual_pro')
  })

  it('never trusts an unrecognised/tampered URL param — falls through to the stored value', () => {
    expect(resolveInitialTier('amount=1', 'individual_elite', VALID, 'individual_pro')).toBe('individual_elite')
  })

  it('never trusts an unrecognised/tampered stored value — falls through to the default', () => {
    expect(resolveInitialTier(null, 'not-a-real-tier', VALID, 'individual_pro')).toBe('individual_pro')
  })

  it('an unrecognised URL param AND an unrecognised stored value both fall through to the default', () => {
    expect(resolveInitialTier('gym_100', 'trainer_10', VALID, 'individual_pro')).toBe('individual_pro')
  })
})

import { describe, it, expect } from 'vitest'
import { resolveHomeForContexts, resolveHomeForProfile, type ProfileContext } from '@/lib/product-context'

function ctx(overrides: Partial<ProfileContext> = {}): ProfileContext {
  return { id: 'p1', audience: 'gym', role: 'member', gym_id: 'g1', is_primary: true, onboarding_complete: true, ...overrides }
}

describe('resolveHomeForContexts — Phase 6.6 Part 9/10/11 (Scenarios C/D)', () => {
  it('Scenario D — single-context login routes directly, identically to resolveHomeForProfile', () => {
    const context = ctx({ id: 'p1', audience: 'individual', role: 'member' })
    const result = resolveHomeForContexts([context])
    expect(result).toEqual({ type: 'single', route: resolveHomeForProfile(context) })
    expect(result).toEqual({ type: 'single', route: '/individual/app' })
  })

  it('returns "none" for a person with zero profile rows', () => {
    expect(resolveHomeForContexts([])).toEqual({ type: 'none' })
  })

  it('Scenario C — multi-context with no last-used hint shows the chooser, listing every context', () => {
    const gym = ctx({ id: 'p1', audience: 'gym', role: 'member', is_primary: true })
    const individual = ctx({ id: 'p2', audience: 'individual', role: 'member', gym_id: null, is_primary: false })
    const result = resolveHomeForContexts([gym, individual])
    expect(result.type).toBe('chooser')
    if (result.type === 'chooser') {
      expect(result.options).toHaveLength(2)
      expect(result.options.map(o => o.productContext).sort()).toEqual(['gym', 'individual'])
    }
  })

  it('Scenario C — multi-context WITH a valid last-used hint routes directly to that context', () => {
    const gym = ctx({ id: 'p1', audience: 'gym', is_primary: true })
    const individual = ctx({ id: 'p2', audience: 'individual', gym_id: null, is_primary: false })
    const result = resolveHomeForContexts([gym, individual], 'p2')
    expect(result).toMatchObject({ type: 'last_used', route: '/individual/app' })
  })

  it('Scenario F — a last-used hint for a profile id NOT in the caller\'s own context list is ignored, not trusted', () => {
    const gym = ctx({ id: 'p1', audience: 'gym', is_primary: true })
    const individual = ctx({ id: 'p2', audience: 'individual', gym_id: null, is_primary: false })
    // "someone-elses-profile-id" never appears in this person's own contexts.
    const result = resolveHomeForContexts([gym, individual], 'someone-elses-profile-id')
    expect(result.type).toBe('chooser') // falls back to the chooser, never a guess
  })
})

describe('resolveHomeForContexts — Session 3 Part 5, preferredContext (dual-context Gym login)', () => {
  it('a Gym member whose Individual context is PRIMARY is still routed to Gym when logging in through the Gym door', () => {
    // is_primary is on the individual context here — reproduces the exact
    // bug: Gym login must not route on is_primary at all.
    const gym = ctx({ id: 'p1', audience: 'gym', role: 'member', is_primary: false })
    const individual = ctx({ id: 'p2', audience: 'individual', role: 'member', gym_id: null, is_primary: true })
    const result = resolveHomeForContexts([gym, individual], undefined, 'gym')
    expect(result).toMatchObject({ type: 'last_used', route: '/member-dashboard' })
  })

  it('a gym_owner whose Individual context is primary is still routed to /gym-dashboard through the Gym door', () => {
    const gym = ctx({ id: 'p1', audience: 'gym', role: 'gym_owner', is_primary: false })
    const individual = ctx({ id: 'p2', audience: 'individual', role: 'member', gym_id: null, is_primary: true })
    const result = resolveHomeForContexts([gym, individual], undefined, 'gym')
    expect(result).toMatchObject({ type: 'last_used', route: '/gym-dashboard' })
  })

  it('an explicit last-used hint still outranks the entry-point preference', () => {
    const gym = ctx({ id: 'p1', audience: 'gym', is_primary: false })
    const individual = ctx({ id: 'p2', audience: 'individual', gym_id: null, is_primary: true })
    const result = resolveHomeForContexts([gym, individual], 'p2', 'gym')
    expect(result).toMatchObject({ type: 'last_used', route: '/individual/app' })
  })

  it('a "trainer" audience context still counts as the Gym product (Academy/Trainer are Gym-product facets)', () => {
    const individual = ctx({ id: 'p2', audience: 'individual', gym_id: null, is_primary: true })
    const trainer = ctx({ id: 'p3', audience: 'trainer', role: 'gym_owner', gym_id: 'g2', is_primary: false })
    const result = resolveHomeForContexts([individual, trainer], undefined, 'gym')
    expect(result).toMatchObject({ type: 'last_used', route: '/gym-dashboard' })
  })

  it('a single-context person is unaffected by preferredContext (zero behavior change)', () => {
    const individual = ctx({ id: 'p2', audience: 'individual', is_primary: true })
    const result = resolveHomeForContexts([individual], undefined, 'gym')
    expect(result).toEqual({ type: 'single', route: '/individual/app' })
  })
})

describe('resolveHomeForProfile — unchanged for single-context users (backward compatibility)', () => {
  it('routes a Gym owner to /gym-dashboard exactly as before', () => {
    expect(resolveHomeForProfile({ role: 'gym_owner', audience: 'gym', onboarding_complete: true })).toBe('/gym-dashboard')
  })
  it('routes an Individual member to /individual/app exactly as before', () => {
    expect(resolveHomeForProfile({ role: 'member', audience: 'individual', onboarding_complete: true })).toBe('/individual/app')
  })
  it('routes super_admin to /admin exactly as before', () => {
    expect(resolveHomeForProfile({ role: 'super_admin', audience: 'individual', onboarding_complete: false })).toBe('/admin')
  })
})

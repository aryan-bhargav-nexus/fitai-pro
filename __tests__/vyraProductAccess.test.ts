import { describe, it, expect } from 'vitest'
import { makeFakeSupabase, type FakeDB } from './testUtils'
import { resolveVyraProductAccess } from '@/lib/vyra/productAccess'

function gymRow(overrides: Partial<Record<string, unknown>> = {}) {
  return { id: 'gym-profile-1', user_id: 'u1', gym_id: 'gym-a', audience: 'gym', role: 'member', is_primary: true, ...overrides }
}
function individualRow(overrides: Partial<Record<string, unknown>> = {}) {
  // subscription_status: 'active' grants entitlement independent of `now`
  // (getEffectiveEntitlementTier returns plan_tier directly for 'active'),
  // so these fixtures stay valid regardless of when the test suite runs.
  return {
    id: 'individual-profile-1', user_id: 'u1', audience: 'individual', role: 'member', is_primary: false,
    subscription_status: 'active', plan_tier: 'individual_pro', trial_ends_at: null, past_due_since: null,
    ...overrides,
  }
}

// Phase 3A Part 3/21 — resolveVyraProductAccess is the one entry point both
// chat routes resolve product access through. These tests prove: each
// product resolves its own audience-scoped profile, a dual-context user's
// profiles are never mixed across products, and a missing profile fails
// safely (never falls back to the other product) — for BOTH products.
describe('resolveVyraProductAccess — Phase 3A', () => {
  it('individual: resolves the Individual profile for an Individual-only user', async () => {
    const db: FakeDB = { profiles: [individualRow()] }
    const supabase = makeFakeSupabase(db) as never
    const access = await resolveVyraProductAccess(supabase, 'u1', 'individual')
    expect(access.allowed).toBe(true)
    expect(access.product).toBe('individual')
    expect(access.profile?.id).toBe('individual-profile-1')
  })

  it('gym: resolves the Gym profile for a Gym-only user', async () => {
    const db: FakeDB = { profiles: [gymRow()] }
    const supabase = makeFakeSupabase(db) as never
    const access = await resolveVyraProductAccess(supabase, 'u1', 'gym')
    expect(access.allowed).toBe(true)
    expect(access.product).toBe('gym')
    expect(access.profile?.id).toBe('gym-profile-1')
  })

  it('dual-context user: individual resolution never returns the Gym row', async () => {
    const db: FakeDB = { profiles: [gymRow(), individualRow()] }
    const supabase = makeFakeSupabase(db) as never
    const access = await resolveVyraProductAccess(supabase, 'u1', 'individual')
    expect(access.allowed).toBe(true)
    expect(access.profile?.id).toBe('individual-profile-1')
    expect(access.profile?.audience).toBe('individual')
  })

  it('dual-context user: gym resolution never returns the Individual row', async () => {
    const db: FakeDB = { profiles: [gymRow(), individualRow()] }
    const supabase = makeFakeSupabase(db) as never
    const access = await resolveVyraProductAccess(supabase, 'u1', 'gym')
    expect(access.allowed).toBe(true)
    // resolveWorkoutMemberContext (what the 'gym' branch calls) only returns
    // {id, gym_id, context} — not a full profiles row — so assert identity
    // via id rather than an `audience` field that isn't present here.
    expect(access.profile?.id).toBe('gym-profile-1')
    expect(access.profile?.id).not.toBe('individual-profile-1')
  })

  it('no Individual profile fails safely — never falls back to a Gym row', async () => {
    const db: FakeDB = { profiles: [gymRow()] }
    const supabase = makeFakeSupabase(db) as never
    const access = await resolveVyraProductAccess(supabase, 'u1', 'individual')
    expect(access.allowed).toBe(false)
    expect(access.reason).toBe('no_profile')
    expect(access.profile).toBeNull()
  })

  it('no Gym profile fails safely — never falls back to an Individual row', async () => {
    const db: FakeDB = { profiles: [individualRow()] }
    const supabase = makeFakeSupabase(db) as never
    const access = await resolveVyraProductAccess(supabase, 'u1', 'gym')
    expect(access.allowed).toBe(false)
    expect(access.reason).toBe('no_profile')
    expect(access.profile).toBeNull()
  })

  it('individual: an Individual profile without valid entitlement is still denied (unchanged from resolveVyraAccess)', async () => {
    const db: FakeDB = { profiles: [individualRow({ subscription_status: 'inactive', plan_tier: 'free', trial_ends_at: null })] }
    const supabase = makeFakeSupabase(db) as never
    const access = await resolveVyraProductAccess(supabase, 'u1', 'individual')
    expect(access.allowed).toBe(false)
    expect(access.reason).toBe('entitlement_required')
  })

  it('gym: no entitlement concept — a Gym member profile is allowed regardless of any subscription-like field', async () => {
    const db: FakeDB = { profiles: [gymRow({ subscription_status: 'inactive', plan_tier: 'free' })] }
    const supabase = makeFakeSupabase(db) as never
    const access = await resolveVyraProductAccess(supabase, 'u1', 'gym')
    expect(access.allowed).toBe(true)
  })

  it('never resolves another user\'s profile for either product', async () => {
    const db: FakeDB = {
      profiles: [gymRow({ id: 'gym-profile-2', user_id: 'u2' }), individualRow({ id: 'individual-profile-2', user_id: 'u2' })],
    }
    const supabase = makeFakeSupabase(db) as never
    const gymAccess = await resolveVyraProductAccess(supabase, 'u1', 'gym')
    const individualAccess = await resolveVyraProductAccess(supabase, 'u1', 'individual')
    expect(gymAccess.allowed).toBe(false)
    expect(individualAccess.allowed).toBe(false)
  })
})

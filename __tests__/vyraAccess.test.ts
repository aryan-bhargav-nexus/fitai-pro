import { describe, it, expect } from 'vitest'
import { makeFakeSupabase, type FakeDB } from './testUtils'
import { resolveVyraAccess } from '@/lib/individual/vyraAccess'

const NOW = new Date('2026-01-05T00:00:00Z')

function gymRow(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 'gym-profile-1', user_id: 'u1', audience: 'gym', role: 'member', is_primary: true,
    subscription_status: null, plan_tier: null, trial_ends_at: null, past_due_since: null,
    ...overrides,
  }
}

function individualRow(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 'individual-profile-1', user_id: 'u1', audience: 'individual', role: 'member', is_primary: false,
    subscription_status: 'trialing', plan_tier: 'individual_pro', trial_ends_at: '2026-01-08T00:00:00Z', past_due_since: null,
    ...overrides,
  }
}

// Phase 7 Part 2/19 — resolveVyraAccess is the ONE authoritative gate every
// sensitive VYRA route calls. These tests exercise the multi-product
// dimension specifically: a person with a Gym context, an Individual
// context, or both, resolved purely by audience — entitlement is checked
// independently of which row (if any) is that identity's primary context.
describe('resolveVyraAccess — Phase 6.6 multi-product + Phase 7 entitlement', () => {
  it('Gym-only identity (no Individual context at all) is denied — no_profile', async () => {
    const db: FakeDB = { profiles: [gymRow()] }
    const supabase = makeFakeSupabase(db) as never
    const access = await resolveVyraAccess(supabase, 'u1', NOW)
    expect(access.allowed).toBe(false)
    expect(access.reason).toBe('no_profile')
  })

  it('Gym-primary identity WITH a valid Individual trial is allowed — resolves the Individual row, not the Gym one', async () => {
    const db: FakeDB = { profiles: [gymRow(), individualRow()] }
    const supabase = makeFakeSupabase(db) as never
    const access = await resolveVyraAccess(supabase, 'u1', NOW)
    expect(access.allowed).toBe(true)
    expect(access.profile?.id).toBe('individual-profile-1')
    expect(access.profile?.audience).toBe('individual')
  })

  it('Gym-primary identity WITH an Individual context but NO valid entitlement (e.g. free preview) is denied', async () => {
    const db: FakeDB = { profiles: [gymRow(), individualRow({ subscription_status: 'inactive', plan_tier: 'free', trial_ends_at: null })] }
    const supabase = makeFakeSupabase(db) as never
    const access = await resolveVyraAccess(supabase, 'u1', NOW)
    expect(access.allowed).toBe(false)
    expect(access.reason).toBe('entitlement_required')
  })

  it('Individual-only identity (no Gym context) with an active paid subscription is allowed', async () => {
    const db: FakeDB = { profiles: [individualRow({ subscription_status: 'active', plan_tier: 'individual_elite', trial_ends_at: null, id: 'individual-profile-2', user_id: 'u2' })] }
    const supabase = makeFakeSupabase(db) as never
    const access = await resolveVyraAccess(supabase, 'u2', NOW)
    expect(access.allowed).toBe(true)
  })

  it('Individual context with an expired trial is denied, not merely because it has an Individual audience', async () => {
    const db: FakeDB = { profiles: [individualRow({ trial_ends_at: '2026-01-01T00:00:00Z', id: 'individual-profile-3', user_id: 'u3' })] }
    const supabase = makeFakeSupabase(db) as never
    const access = await resolveVyraAccess(supabase, 'u3', NOW)
    expect(access.allowed).toBe(false)
    expect(access.reason).toBe('entitlement_required')
  })
})

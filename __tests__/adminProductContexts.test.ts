import { describe, it, expect } from 'vitest'
import { makeFakeSupabase, type FakeDB } from './testUtils'
import { getAdminProductAccess, hasAnyAdminAccess } from '@/lib/identity/adminContext'

describe('getAdminProductAccess — Phase 6.6 Part 14-17', () => {
  it('Scenario J — founder: Gym super_admin preserved, Trainer + Individual admin granted', async () => {
    const db: FakeDB = {
      profiles: [{ id: 'founder-profile', user_id: 'founder-uid', role: 'super_admin', is_primary: true, audience: 'individual' }],
      admin_product_contexts: [
        { user_id: 'founder-uid', product: 'trainer' },
        { user_id: 'founder-uid', product: 'individual' },
      ],
    }
    const supabase = makeFakeSupabase(db) as never
    const access = await getAdminProductAccess(supabase, 'founder-uid')
    expect(access).toEqual({ gym: true, trainer: true, individual: true })
  })

  it('Scenario K — a normal Individual user has no admin access to anything', async () => {
    const db: FakeDB = {
      profiles: [{ id: 'p1', user_id: 'user-uid', role: 'member', is_primary: true, audience: 'individual' }],
      admin_product_contexts: [],
    }
    const supabase = makeFakeSupabase(db) as never
    const access = await getAdminProductAccess(supabase, 'user-uid')
    expect(access).toEqual({ gym: false, trainer: false, individual: false })
    expect(hasAnyAdminAccess(access)).toBe(false)
  })

  it('Scenario K — a Gym member has no admin access, even to Gym (role=member, not super_admin)', async () => {
    const db: FakeDB = {
      profiles: [{ id: 'p1', user_id: 'member-uid', role: 'member', is_primary: true, audience: 'gym', gym_id: 'g1' }],
      admin_product_contexts: [],
    }
    const supabase = makeFakeSupabase(db) as never
    const access = await getAdminProductAccess(supabase, 'member-uid')
    expect(access.gym).toBe(false)
  })

  it('Scenario K — a Trainer OWNER does not become Trainer super-admin merely by owning a Trainer account', async () => {
    const db: FakeDB = {
      profiles: [{ id: 'p1', user_id: 'trainer-owner-uid', role: 'gym_owner', is_primary: true, audience: 'trainer', gym_id: 'g1' }],
      admin_product_contexts: [], // no explicit grant on file
    }
    const supabase = makeFakeSupabase(db) as never
    const access = await getAdminProductAccess(supabase, 'trainer-owner-uid')
    expect(access.trainer).toBe(false)
    expect(access.gym).toBe(false)
  })

  it('grants are per-user — one person\'s admin_product_contexts rows never leak into another\'s access check', async () => {
    const db: FakeDB = {
      profiles: [
        { id: 'p1', user_id: 'uid-a', role: 'member', is_primary: true, audience: 'individual' },
        { id: 'p2', user_id: 'uid-b', role: 'member', is_primary: true, audience: 'individual' },
      ],
      admin_product_contexts: [{ user_id: 'uid-a', product: 'individual' }],
    }
    const supabase = makeFakeSupabase(db) as never
    const accessA = await getAdminProductAccess(supabase, 'uid-a')
    const accessB = await getAdminProductAccess(supabase, 'uid-b')
    expect(accessA.individual).toBe(true)
    expect(accessB.individual).toBe(false)
  })
})

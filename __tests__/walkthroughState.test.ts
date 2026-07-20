import { describe, it, expect } from 'vitest'
import { makeFakeSupabase, type FakeDB } from './testUtils'
import { getWalkthroughState, setWalkthroughSeen } from '@/lib/individual/walkthroughState'

describe('getWalkthroughState', () => {
  it('reads both flags from the profile row', async () => {
    const db: FakeDB = { profiles: [{ id: 'p1', pwa_walkthrough_seen: true, product_walkthrough_seen: false }] }
    const supabase = makeFakeSupabase(db) as never
    const state = await getWalkthroughState(supabase, 'p1')
    expect(state).toEqual({ pwaWalkthroughSeen: true, productWalkthroughSeen: false, source: 'db' })
  })

  it('defaults both flags to false when the profile row exists but the columns are undefined', async () => {
    const db: FakeDB = { profiles: [{ id: 'p1' }] }
    const supabase = makeFakeSupabase(db) as never
    const state = await getWalkthroughState(supabase, 'p1')
    expect(state).toEqual({ pwaWalkthroughSeen: false, productWalkthroughSeen: false, source: 'db' })
  })

  it('degrades to unavailable (never throws) when the query errors — e.g. the migration is not applied yet', async () => {
    const db: FakeDB = { profiles: [] } // no matching row -> the fake mock's strict single() errors
    const supabase = makeFakeSupabase(db) as never
    const state = await getWalkthroughState(supabase, 'missing-profile')
    expect(state).toEqual({ pwaWalkthroughSeen: false, productWalkthroughSeen: false, source: 'unavailable' })
  })
})

describe('setWalkthroughSeen', () => {
  it('updates the pwa flag on the correct profile row', async () => {
    const db: FakeDB = { profiles: [{ id: 'p1', pwa_walkthrough_seen: false }] }
    const supabase = makeFakeSupabase(db) as never
    const result = await setWalkthroughSeen(supabase, 'p1', 'pwa', true)
    expect(result.ok).toBe(true)
    expect(db.profiles![0].pwa_walkthrough_seen).toBe(true)
  })

  it('updates the product flag independently of the pwa flag', async () => {
    const db: FakeDB = { profiles: [{ id: 'p1', pwa_walkthrough_seen: true, product_walkthrough_seen: false }] }
    const supabase = makeFakeSupabase(db) as never
    await setWalkthroughSeen(supabase, 'p1', 'product', true)
    expect(db.profiles![0]).toMatchObject({ pwa_walkthrough_seen: true, product_walkthrough_seen: true })
  })

  it('reports failure honestly instead of throwing when the write fails', async () => {
    const db: FakeDB = { profiles: [{ id: 'p1' }] }
    const supabase = makeFakeSupabase(db, { failOn: { table: 'profiles', op: 'update', error: { message: 'column does not exist' } } }) as never
    const result = await setWalkthroughSeen(supabase, 'p1', 'pwa', true)
    expect(result.ok).toBe(false)
  })
})

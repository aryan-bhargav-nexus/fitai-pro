import { describe, it, expect } from 'vitest'
import { makeFakeSupabase, type FakeDB } from './testUtils'
import { getBcaEntitlement, getRegenerationEntitlement, recordBcaAnalysis, recordPlanRegeneration } from '@/lib/individual/entitlements'

function trialingProfile(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 'm1', role: 'member', plan_tier: 'individual_pro', subscription_status: 'trialing',
    trial_started_at: '2026-01-01T00:00:00Z', trial_ends_at: '2026-01-16T00:00:00Z',
    day_13_reminder_sent_at: null, day_14_reminder_sent_at: null, current_period_start: null,
    ...overrides,
  }
}

describe('getBcaEntitlement / getRegenerationEntitlement — Phase 6 Part 3', () => {
  it('are separate counters — using one never affects the other', async () => {
    const db: FakeDB = {
      bca_analysis_events: [{ id: 'e1', member_id: 'm1', created_at: '2026-01-05T00:00:00Z' }],
      plan_regeneration_events: [],
    }
    const supabase = makeFakeSupabase(db) as never
    const profile = trialingProfile()

    const bca = await getBcaEntitlement(supabase, profile as never, new Date('2026-01-10T00:00:00Z'))
    const regen = await getRegenerationEntitlement(supabase, profile as never, new Date('2026-01-10T00:00:00Z'))

    // Pro: 2 BCA/month, 3 regenerations/month.
    expect(bca).toEqual({ cap: 2, used: 1, remaining: 1, tier: 'individual_pro' })
    expect(regen).toEqual({ cap: 3, used: 0, remaining: 3, tier: 'individual_pro' })
  })

  it('reports zero remaining once the cap is reached, never negative', async () => {
    const db: FakeDB = {
      bca_analysis_events: [
        { id: 'e1', member_id: 'm1', created_at: '2026-01-05T00:00:00Z' },
        { id: 'e2', member_id: 'm1', created_at: '2026-01-06T00:00:00Z' },
      ],
    }
    const supabase = makeFakeSupabase(db) as never
    const bca = await getBcaEntitlement(supabase, trialingProfile() as never, new Date('2026-01-10T00:00:00Z'))
    expect(bca.remaining).toBe(0)
  })

  it('Starter has 0 regenerations by design — always zero remaining, never a crash', async () => {
    const db: FakeDB = { plan_regeneration_events: [] }
    const supabase = makeFakeSupabase(db) as never
    const profile = trialingProfile({ plan_tier: 'individual_solo' })
    const regen = await getRegenerationEntitlement(supabase, profile as never, new Date('2026-01-10T00:00:00Z'))
    expect(regen).toEqual({ cap: 0, used: 0, remaining: 0, tier: 'individual_solo' })
  })

  it('only counts events since the current cycle start (trial_started_at while trialing)', async () => {
    const db: FakeDB = {
      bca_analysis_events: [
        { id: 'old', member_id: 'm1', created_at: '2025-12-01T00:00:00Z' }, // before this trial started
        { id: 'new', member_id: 'm1', created_at: '2026-01-05T00:00:00Z' },
      ],
    }
    const supabase = makeFakeSupabase(db) as never
    const bca = await getBcaEntitlement(supabase, trialingProfile() as never, new Date('2026-01-10T00:00:00Z'))
    expect(bca.used).toBe(1) // only the post-trial-start event counts
  })

  it('returns no entitlement (cap 0) for someone with no active tier (free/inactive)', async () => {
    const db: FakeDB = {}
    const supabase = makeFakeSupabase(db) as never
    const profile = trialingProfile({ subscription_status: 'inactive', plan_tier: 'free' })
    const bca = await getBcaEntitlement(supabase, profile as never, new Date('2026-01-10T00:00:00Z'))
    expect(bca).toEqual({ cap: 0, used: 0, remaining: 0, tier: null })
  })

  it('super_admin is uncapped', async () => {
    const db: FakeDB = {}
    const supabase = makeFakeSupabase(db) as never
    const profile = trialingProfile({ role: 'super_admin' })
    const bca = await getBcaEntitlement(supabase, profile as never, new Date('2026-01-10T00:00:00Z'))
    expect(bca).toEqual({ cap: null, used: 0, remaining: null, tier: null })
  })
})

describe('recordBcaAnalysis / recordPlanRegeneration', () => {
  it('insert into their own separate tables', async () => {
    const db: FakeDB = {}
    const supabase = makeFakeSupabase(db) as never
    await recordBcaAnalysis(supabase, 'm1')
    await recordPlanRegeneration(supabase, 'm1')
    expect(db.bca_analysis_events).toHaveLength(1)
    expect(db.plan_regeneration_events).toHaveLength(1)
    expect(db.bca_analysis_events![0].member_id).toBe('m1')
    expect(db.plan_regeneration_events![0].member_id).toBe('m1')
  })
})

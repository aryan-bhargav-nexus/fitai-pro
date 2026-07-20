import { describe, it, expect } from 'vitest'
import { makeFakeSupabase, type FakeDB } from './testUtils'
import { getBcaEntitlement, getRegenerationEntitlement, recordBcaAnalysis, recordPlanRegeneration } from '@/lib/individual/entitlements'

function trialingProfile(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 'm1', role: 'member', plan_tier: 'individual_pro', subscription_status: 'trialing',
    trial_started_at: '2026-01-01T00:00:00Z', trial_ends_at: '2026-01-08T00:00:00Z',
    day_5_reminder_sent_at: null, day_6_reminder_sent_at: null, current_period_start: null,
    ...overrides,
  }
}

function activeProfile(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 'm1', role: 'member', plan_tier: 'individual_pro', subscription_status: 'active',
    trial_started_at: '2025-12-01T00:00:00Z', trial_ends_at: '2025-12-08T00:00:00Z',
    day_5_reminder_sent_at: null, day_6_reminder_sent_at: null, current_period_start: '2026-01-01T00:00:00Z',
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
    // Pro is SELECTED, but the person is on the ACTIVE (post-trial-conversion)
    // plan here — active always grants the selected tier's full entitlement.
    const profile = activeProfile()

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
    const bca = await getBcaEntitlement(supabase, activeProfile() as never, new Date('2026-01-10T00:00:00Z'))
    expect(bca.remaining).toBe(0)
  })

  it('Starter has 0 regenerations by design — always zero remaining, never a crash', async () => {
    const db: FakeDB = { plan_regeneration_events: [] }
    const supabase = makeFakeSupabase(db) as never
    const profile = activeProfile({ plan_tier: 'individual_solo' })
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
    const bca = await getBcaEntitlement(supabase, trialingProfile() as never, new Date('2026-01-06T00:00:00Z'))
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

// Phase 6.7 Part 4/5/6/18 — the founder's final trial architecture: trial
// entitlement is ALWAYS Starter (2 BCA / 0 regenerations), regardless of
// which plan (Starter/Pro/Elite) was selected for post-trial billing.
describe('Trial entitlement is always Starter, regardless of selected plan — Phase 6.7 Part 4/5', () => {
  it('a trial with Starter selected gets Starter caps: 2 BCA, 0 regenerations', async () => {
    const db: FakeDB = {}
    const supabase = makeFakeSupabase(db) as never
    const profile = trialingProfile({ plan_tier: 'individual_solo' })
    const bca = await getBcaEntitlement(supabase, profile as never, new Date('2026-01-05T00:00:00Z'))
    const regen = await getRegenerationEntitlement(supabase, profile as never, new Date('2026-01-05T00:00:00Z'))
    expect(bca).toEqual({ cap: 2, used: 0, remaining: 2, tier: 'individual_solo' })
    expect(regen).toEqual({ cap: 0, used: 0, remaining: 0, tier: 'individual_solo' })
  })

  it('a trial with Pro selected STILL gets only Starter caps — Pro features (3 regenerations) unavailable during trial', async () => {
    const db: FakeDB = {}
    const supabase = makeFakeSupabase(db) as never
    const profile = trialingProfile({ plan_tier: 'individual_pro' })
    const bca = await getBcaEntitlement(supabase, profile as never, new Date('2026-01-05T00:00:00Z'))
    const regen = await getRegenerationEntitlement(supabase, profile as never, new Date('2026-01-05T00:00:00Z'))
    expect(bca).toEqual({ cap: 2, used: 0, remaining: 2, tier: 'individual_solo' })
    expect(regen).toEqual({ cap: 0, used: 0, remaining: 0, tier: 'individual_solo' }) // never 3 (Pro's regen cap)
  })

  it('a trial with Elite selected STILL gets only Starter caps — Elite features (4 BCA / 6 regenerations) unavailable during trial', async () => {
    const db: FakeDB = {}
    const supabase = makeFakeSupabase(db) as never
    const profile = trialingProfile({ plan_tier: 'individual_elite' })
    const bca = await getBcaEntitlement(supabase, profile as never, new Date('2026-01-05T00:00:00Z'))
    const regen = await getRegenerationEntitlement(supabase, profile as never, new Date('2026-01-05T00:00:00Z'))
    expect(bca).toEqual({ cap: 2, used: 0, remaining: 2, tier: 'individual_solo' }) // never 4 (Elite's BCA cap)
    expect(regen).toEqual({ cap: 0, used: 0, remaining: 0, tier: 'individual_solo' }) // never 6 (Elite's regen cap)
  })

  it('trial_cancelled (still within trial_ends_at) also stays Starter-only, whatever was selected', async () => {
    const db: FakeDB = {}
    const supabase = makeFakeSupabase(db) as never
    const profile = trialingProfile({ subscription_status: 'trial_cancelled', plan_tier: 'individual_elite' })
    const bca = await getBcaEntitlement(supabase, profile as never, new Date('2026-01-05T00:00:00Z'))
    expect(bca.tier).toBe('individual_solo')
  })

  it('the client cannot escalate trial entitlement by claiming a different plan_tier — server derives the tier solely from subscription_status while trialing', async () => {
    const db: FakeDB = {}
    const supabase = makeFakeSupabase(db) as never
    for (const claimedTier of ['individual_solo', 'individual_pro', 'individual_elite', 'anything-a-client-could-send']) {
      const profile = trialingProfile({ plan_tier: claimedTier })
      const bca = await getBcaEntitlement(supabase, profile as never, new Date('2026-01-05T00:00:00Z'))
      expect(bca.tier).toBe('individual_solo')
      expect(bca.cap).toBe(2)
    }
  })
})

describe('Fresh allowance on trial -> paid conversion (Phase 6.7 Part 6) — never carries trial usage into the paid cycle', () => {
  it('trial usage (before current_period_start) is excluded once active — a fresh cycle begins at conversion', async () => {
    const db: FakeDB = {
      bca_analysis_events: [
        { id: 'trial-usage-1', member_id: 'm1', created_at: '2026-01-02T00:00:00Z' }, // during the 7-day trial
        { id: 'trial-usage-2', member_id: 'm1', created_at: '2026-01-06T00:00:00Z' }, // during the 7-day trial
      ],
    }
    const supabase = makeFakeSupabase(db) as never
    // Converted to Pro at current_period_start — after the trial's 2 BCA were
    // used, the fresh paid cycle must start unused, not inherit the 2 used.
    const profile = activeProfile({ current_period_start: '2026-01-08T00:00:00Z' })
    const bca = await getBcaEntitlement(supabase, profile as never, new Date('2026-01-10T00:00:00Z'))
    expect(bca).toEqual({ cap: 2, used: 0, remaining: 2, tier: 'individual_pro' })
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

import { describe, it, expect } from 'vitest'
import { makeFakeSupabase, type FakeDB } from './testUtils'
import { computeUsageWindowStart, getBcaEntitlement, getRegenerationEntitlement } from '@/lib/individual/entitlements'

// Phase 2 Part 21 — the independent 30-day usage-window anchor
// (individual_usage_period_start) is COMPLETELY decoupled from Razorpay's
// billing cadence (Day-40 first renewal, then monthly). These tests pin the
// exact boundary math the report's "USAGE WINDOW TESTS" section demands:
// Day 0/29 same window, Day 30 new window, Day 39 still second window,
// Day 40 (a Razorpay renewal date) does NOT reset usage, Day 59 same second
// window, Day 60 third window — for all three tiers, with no rollover.

const ANCHOR = new Date('2026-01-01T00:00:00Z')
const day = (n: number) => new Date(ANCHOR.getTime() + n * 86_400_000)

function payFirstProfile(tier: string, overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 'm1',
    role: 'member',
    plan_tier: tier,
    subscription_status: 'active',
    trial_started_at: null,
    trial_ends_at: null,
    day_5_reminder_sent_at: null,
    day_6_reminder_sent_at: null,
    current_period_start: null, // Phase 2 Part 1 — deliberately NOT the source of truth anymore
    individual_usage_period_start: ANCHOR.toISOString(),
    ...overrides,
  }
}

describe('computeUsageWindowStart — pure boundary math (Phase 2 Part 21)', () => {
  it('Day 0 resolves to the anchor itself', () => {
    expect(computeUsageWindowStart(ANCHOR, day(0)).toISOString()).toBe(ANCHOR.toISOString())
  })

  it('Day 29 is still inside the FIRST window (starts at the anchor)', () => {
    expect(computeUsageWindowStart(ANCHOR, day(29)).toISOString()).toBe(ANCHOR.toISOString())
  })

  it('Day 30 rolls into the SECOND window (starts 30 days after the anchor)', () => {
    expect(computeUsageWindowStart(ANCHOR, day(30)).toISOString()).toBe(day(30).toISOString())
  })

  it('Day 39 is still inside the SECOND window — a Razorpay renewal date never moves it', () => {
    expect(computeUsageWindowStart(ANCHOR, day(39)).toISOString()).toBe(day(30).toISOString())
  })

  it('Day 40 (the first Razorpay recurring charge) is STILL the second usage window, not a new one', () => {
    expect(computeUsageWindowStart(ANCHOR, day(40)).toISOString()).toBe(day(30).toISOString())
  })

  it('Day 59 is still the SECOND window', () => {
    expect(computeUsageWindowStart(ANCHOR, day(59)).toISOString()).toBe(day(30).toISOString())
  })

  it('Day 60 rolls into the THIRD window', () => {
    expect(computeUsageWindowStart(ANCHOR, day(60)).toISOString()).toBe(day(60).toISOString())
  })

  it('Day 69 is still the THIRD window — the second Razorpay renewal (Day 70) has not happened yet', () => {
    expect(computeUsageWindowStart(ANCHOR, day(69)).toISOString()).toBe(day(60).toISOString())
  })

  it('Day 70 (the second Razorpay recurring charge) is STILL the third usage window, not a fourth one', () => {
    expect(computeUsageWindowStart(ANCHOR, day(70)).toISOString()).toBe(day(60).toISOString())
  })
})

describe('Usage-window anchor is independent of Razorpay billing state (Phase 2 Part 1/4)', () => {
  it('a Day-40 renewal (current_period_start advancing) does not reset BCA/regeneration usage — the anchor never moves', async () => {
    const db: FakeDB = {
      bca_analysis_events: [
        { id: 'e1', member_id: 'm1', created_at: day(31).toISOString() }, // used inside the 2nd window
      ],
    }
    const supabase = makeFakeSupabase(db) as never
    // Razorpay's own billing period has already rolled to Day 40, but the
    // usage anchor (individual_usage_period_start) is untouched — exactly
    // what computeIndividualPayFirstPatch guarantees by never including it
    // in a renewal patch.
    const profile = payFirstProfile('individual_pro', { current_period_start: day(40).toISOString() })
    const bca = await getBcaEntitlement(supabase, profile as never, day(40))
    // Pro: 2 BCA/month. One used since the 2nd window started (Day 30) — the
    // Day-40 renewal must not have reset it to 0 used, nor rolled it to a
    // THIRD window early.
    expect(bca).toEqual({ cap: 2, used: 1, remaining: 1, tier: 'individual_pro' })
  })

  it('a Day-70 renewal (the SECOND recurring charge) also does not reset usage — still the third window', async () => {
    const db: FakeDB = {
      plan_regeneration_events: [
        { id: 'e1', member_id: 'm1', created_at: day(61).toISOString() }, // used inside the 3rd window
      ],
    }
    const supabase = makeFakeSupabase(db) as never
    const profile = payFirstProfile('individual_elite', { current_period_start: day(70).toISOString() })
    const regen = await getRegenerationEntitlement(supabase, profile as never, day(70))
    // Elite: 6 regenerations/month. One used since the 3rd window started
    // (Day 60) — the Day-70 renewal must not have reset it to 0, nor rolled
    // it to a FOURTH window early.
    expect(regen).toEqual({ cap: 6, used: 1, remaining: 5, tier: 'individual_elite' })
  })

  it('no rollover: an unused allowance from window 1 never carries into window 2', async () => {
    const db: FakeDB = { plan_regeneration_events: [] } // Elite window 1: 0 of 6 regenerations used
    const supabase = makeFakeSupabase(db) as never
    const profile = payFirstProfile('individual_elite')
    const regenWindow2 = await getRegenerationEntitlement(supabase, profile as never, day(35))
    // Window 2's cap is still exactly 6 — never 12 (6 unused + 6 fresh).
    expect(regenWindow2).toEqual({ cap: 6, used: 0, remaining: 6, tier: 'individual_elite' })
  })

  it('usage in window 1 does not count against window 2 once the boundary passes', async () => {
    const db: FakeDB = {
      bca_analysis_events: [
        { id: 'w1-a', member_id: 'm1', created_at: day(5).toISOString() },
        { id: 'w1-b', member_id: 'm1', created_at: day(10).toISOString() }, // Starter: both used in window 1
      ],
    }
    const supabase = makeFakeSupabase(db) as never
    const profile = payFirstProfile('individual_solo')
    const bcaWindow1 = await getBcaEntitlement(supabase, profile as never, day(20))
    expect(bcaWindow1).toEqual({ cap: 2, used: 2, remaining: 0, tier: 'individual_solo' })
    const bcaWindow2 = await getBcaEntitlement(supabase, profile as never, day(30))
    expect(bcaWindow2).toEqual({ cap: 2, used: 0, remaining: 2, tier: 'individual_solo' })
  })
})

describe('Per-tier allowances under the independent usage window — Starter/Pro/Elite (Phase 2 Part 25/26/27)', () => {
  it('Starter: 2 BCA / 0 regenerations, every window', async () => {
    const supabase = makeFakeSupabase({}) as never
    const profile = payFirstProfile('individual_solo')
    expect(await getBcaEntitlement(supabase, profile as never, day(15))).toEqual({ cap: 2, used: 0, remaining: 2, tier: 'individual_solo' })
    expect(await getRegenerationEntitlement(supabase, profile as never, day(15))).toEqual({ cap: 0, used: 0, remaining: 0, tier: 'individual_solo' })
  })

  it('Pro: 2 BCA / 3 regenerations, every window', async () => {
    const supabase = makeFakeSupabase({}) as never
    const profile = payFirstProfile('individual_pro')
    expect(await getBcaEntitlement(supabase, profile as never, day(45))).toEqual({ cap: 2, used: 0, remaining: 2, tier: 'individual_pro' })
    expect(await getRegenerationEntitlement(supabase, profile as never, day(45))).toEqual({ cap: 3, used: 0, remaining: 3, tier: 'individual_pro' })
  })

  it('Elite: 4 BCA / 6 regenerations, every window', async () => {
    const supabase = makeFakeSupabase({}) as never
    const profile = payFirstProfile('individual_elite')
    expect(await getBcaEntitlement(supabase, profile as never, day(65))).toEqual({ cap: 4, used: 0, remaining: 4, tier: 'individual_elite' })
    expect(await getRegenerationEntitlement(supabase, profile as never, day(65))).toEqual({ cap: 6, used: 0, remaining: 6, tier: 'individual_elite' })
  })
})

describe('Legacy fallback — accounts with no individual_usage_period_start are completely unaffected (Phase 2 Part 5/17)', () => {
  it('a legacy paid account (current_period_start, no new anchor) still resolves its usage window exactly as before', async () => {
    const db: FakeDB = { bca_analysis_events: [{ id: 'e1', member_id: 'm1', created_at: '2026-01-05T00:00:00Z' }] }
    const supabase = makeFakeSupabase(db) as never
    const profile = payFirstProfile('individual_pro', { individual_usage_period_start: null, current_period_start: '2026-01-01T00:00:00Z' })
    const bca = await getBcaEntitlement(supabase, profile as never, new Date('2026-01-10T00:00:00Z'))
    expect(bca).toEqual({ cap: 2, used: 1, remaining: 1, tier: 'individual_pro' })
  })

  it('a complimentary/free-preview account (neither anchor nor current_period_start) still falls back to the calendar-month default', async () => {
    const db: FakeDB = {}
    const supabase = makeFakeSupabase(db) as never
    const profile = payFirstProfile('individual_elite', {
      subscription_status: 'inactive',
      individual_usage_period_start: null,
      current_period_start: null,
      access_type: 'complimentary',
      complimentary_expires_at: '2036-01-01T00:00:00Z',
    })
    const bca = await getBcaEntitlement(supabase, profile as never, new Date('2026-01-15T00:00:00Z'))
    expect(bca.cap).toBe(4) // Elite's cap, unaffected by the new anchor logic
  })
})

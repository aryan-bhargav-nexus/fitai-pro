import { describe, it, expect } from 'vitest'
import { computeIndividualPayFirstPatch } from '@/lib/individual/subscriptionWebhookLogic'
import { INDIVIDUAL_FIRST_RENEWAL_DAYS } from '@/lib/billing/plans'

// Phase 2 Part 3/4/5/22 — the pay-first activation/renewal/cancellation
// state machine. Every test here is about what computeIndividualPayFirstPatch
// decides GIVEN a webhook payload's shape; the route itself
// (app/api/razorpay/webhook/route.ts) is a thin, untested-here orchestrator
// around it, matching this codebase's existing pattern for the legacy
// trial's computeIndividualSubscriptionPatch.

const NOW = new Date('2026-01-01T00:00:00Z')
const PLAN = { key: 'individual_elite', memberCap: 1 }
const UPFRONT_PAISE = 99_900 // Elite ₹999

describe('computeIndividualPayFirstPatch — subscription.authenticated (Part 3)', () => {
  it('activates ONLY when a captured payment of the exact expected amount is present', () => {
    const patch = computeIndividualPayFirstPatch({
      eventType: 'subscription.authenticated', now: NOW, expectedUpfrontAmountPaise: UPFRONT_PAISE,
      payment: { status: 'captured', amountPaise: UPFRONT_PAISE },
      subCurrentStart: null, subCurrentEnd: null, plan: PLAN,
      profile: { subscription_status: 'pending_authorization', individual_usage_period_start: null },
    })
    expect(patch).toMatchObject({ subscription_status: 'active', plan_tier: 'individual_elite', member_cap: 1 })
    expect(patch?.individual_usage_period_start).toBe(NOW.toISOString())
  })

  it('is a no-op if there is no payment entity at all — mandate authorization alone is never enough', () => {
    const patch = computeIndividualPayFirstPatch({
      eventType: 'subscription.authenticated', now: NOW, expectedUpfrontAmountPaise: UPFRONT_PAISE,
      payment: null,
      subCurrentStart: null, subCurrentEnd: null, plan: PLAN,
      profile: { subscription_status: 'pending_authorization', individual_usage_period_start: null },
    })
    expect(patch).toBeNull()
  })

  it('is a no-op if the payment is present but not yet captured (e.g. still "authorized")', () => {
    const patch = computeIndividualPayFirstPatch({
      eventType: 'subscription.authenticated', now: NOW, expectedUpfrontAmountPaise: UPFRONT_PAISE,
      payment: { status: 'authorized', amountPaise: UPFRONT_PAISE },
      subCurrentStart: null, subCurrentEnd: null, plan: PLAN,
      profile: { subscription_status: 'pending_authorization', individual_usage_period_start: null },
    })
    expect(patch).toBeNull()
  })

  it('is a no-op if the payment failed', () => {
    const patch = computeIndividualPayFirstPatch({
      eventType: 'subscription.authenticated', now: NOW, expectedUpfrontAmountPaise: UPFRONT_PAISE,
      payment: { status: 'failed', amountPaise: UPFRONT_PAISE },
      subCurrentStart: null, subCurrentEnd: null, plan: PLAN,
      profile: { subscription_status: 'pending_authorization', individual_usage_period_start: null },
    })
    expect(patch).toBeNull()
  })

  it('is a no-op if the captured amount does not match the expected upfront amount (tamper/mismatch defense)', () => {
    const patch = computeIndividualPayFirstPatch({
      eventType: 'subscription.authenticated', now: NOW, expectedUpfrontAmountPaise: UPFRONT_PAISE,
      payment: { status: 'captured', amountPaise: 39_900 }, // Starter's price, not Elite's
      subCurrentStart: null, subCurrentEnd: null, plan: PLAN,
      profile: { subscription_status: 'pending_authorization', individual_usage_period_start: null },
    })
    expect(patch).toBeNull()
  })

  it('is a no-op if the plan cannot be resolved', () => {
    const patch = computeIndividualPayFirstPatch({
      eventType: 'subscription.authenticated', now: NOW, expectedUpfrontAmountPaise: UPFRONT_PAISE,
      payment: { status: 'captured', amountPaise: UPFRONT_PAISE },
      subCurrentStart: null, subCurrentEnd: null, plan: null,
      profile: { subscription_status: 'pending_authorization', individual_usage_period_start: null },
    })
    expect(patch).toBeNull()
  })
})

describe('computeIndividualPayFirstPatch — Day-40 renewal / later charges (Part 4/22)', () => {
  it('subscription.charged at the Day-40 renewal updates billing state but is NOT another activation', () => {
    const t40 = new Date(NOW.getTime() + INDIVIDUAL_FIRST_RENEWAL_DAYS * 86_400_000)
    const patch = computeIndividualPayFirstPatch({
      eventType: 'subscription.charged', now: t40, expectedUpfrontAmountPaise: UPFRONT_PAISE,
      payment: { status: 'captured', amountPaise: UPFRONT_PAISE },
      subCurrentStart: Math.floor(t40.getTime() / 1000), subCurrentEnd: Math.floor(t40.getTime() / 1000) + 30 * 86_400,
      plan: PLAN,
      profile: { subscription_status: 'active', individual_usage_period_start: NOW.toISOString() },
    })
    expect(patch?.subscription_status).toBe('active')
    expect(patch?.current_period_start).toBeTruthy()
    // The critical Part 1/4 invariant: a renewal NEVER touches the usage anchor.
    expect(patch).not.toHaveProperty('individual_usage_period_start')
  })

  it('a later ordinary monthly renewal (well past Day 40) behaves identically — billing state only', () => {
    const patch = computeIndividualPayFirstPatch({
      eventType: 'subscription.charged', now: new Date('2026-06-01T00:00:00Z'), expectedUpfrontAmountPaise: UPFRONT_PAISE,
      payment: { status: 'captured', amountPaise: UPFRONT_PAISE },
      subCurrentStart: 1780000000, subCurrentEnd: 1782600000,
      plan: PLAN,
      profile: { subscription_status: 'active', individual_usage_period_start: NOW.toISOString() },
    })
    expect(patch?.subscription_status).toBe('active')
    expect(patch).not.toHaveProperty('individual_usage_period_start')
  })

  it('clears past_due_since on recovery, exactly like the legacy function', () => {
    const patch = computeIndividualPayFirstPatch({
      eventType: 'subscription.charged', now: NOW, expectedUpfrontAmountPaise: UPFRONT_PAISE,
      payment: null, subCurrentStart: null, subCurrentEnd: null, plan: PLAN,
      profile: { subscription_status: 'past_due', individual_usage_period_start: NOW.toISOString(), past_due_since: '2025-12-20T00:00:00Z' },
    })
    expect(patch?.subscription_status).toBe('active')
    expect(patch?.past_due_since).toBeNull()
  })
})

describe('computeIndividualPayFirstPatch — pending/halted/cancelled (Part 4)', () => {
  it('maps pending/halted to past_due and stamps past_due_since once', () => {
    const patch = computeIndividualPayFirstPatch({
      eventType: 'subscription.halted', now: NOW, expectedUpfrontAmountPaise: UPFRONT_PAISE,
      payment: null, subCurrentStart: null, subCurrentEnd: null, plan: PLAN,
      profile: { subscription_status: 'active', individual_usage_period_start: NOW.toISOString() },
    })
    expect(patch).toEqual({ subscription_status: 'past_due', past_due_since: NOW.toISOString() })
  })

  it('cancellation always maps to a plain "cancelled" — there is no trial_cancelled state in this flow', () => {
    const patch = computeIndividualPayFirstPatch({
      eventType: 'subscription.cancelled', now: NOW, expectedUpfrontAmountPaise: UPFRONT_PAISE,
      payment: null, subCurrentStart: null, subCurrentEnd: null, plan: PLAN,
      profile: { subscription_status: 'active', individual_usage_period_start: NOW.toISOString() },
    })
    expect(patch).toMatchObject({ subscription_status: 'cancelled' })
  })

  it('an unrecognized event returns null rather than guessing', () => {
    const patch = computeIndividualPayFirstPatch({
      eventType: 'subscription.updated', now: NOW, expectedUpfrontAmountPaise: UPFRONT_PAISE,
      payment: null, subCurrentStart: null, subCurrentEnd: null, plan: PLAN,
      profile: { subscription_status: 'active', individual_usage_period_start: NOW.toISOString() },
    })
    expect(patch).toBeNull()
  })
})

describe('Billing-date math (Phase 2 Part 22) — first renewal is exactly Day 40', () => {
  it('INDIVIDUAL_FIRST_RENEWAL_DAYS is 40 (30-day cycle + 10 bonus days)', () => {
    expect(INDIVIDUAL_FIRST_RENEWAL_DAYS).toBe(40)
  })

  it('a subscription created at T0 with startAt = T0 + INDIVIDUAL_FIRST_RENEWAL_DAYS lands exactly 40 days later', () => {
    const t0 = Math.floor(new Date('2026-03-01T00:00:00Z').getTime() / 1000)
    const startAt = t0 + INDIVIDUAL_FIRST_RENEWAL_DAYS * 86_400
    expect(new Date(startAt * 1000).toISOString()).toBe('2026-04-10T00:00:00.000Z')
  })
})

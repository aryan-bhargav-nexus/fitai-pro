import { describe, it, expect } from 'vitest'
import { computeIndividualSubscriptionPatch } from '@/lib/individual/subscriptionWebhookLogic'

const NOW = new Date('2026-01-01T00:00:00Z')
const PLAN = { key: 'individual_pro', memberCap: 1 }

describe('computeIndividualSubscriptionPatch — subscription.authenticated', () => {
  it('grants a new 7-day trial for someone who has never trialed — plan_tier stores the SELECTED plan, not the trial entitlement (Phase 6.7 Part 4)', () => {
    const patch = computeIndividualSubscriptionPatch({
      eventType: 'subscription.authenticated', now: NOW, paidCount: null, subCurrentStart: null, subCurrentEnd: null,
      plan: PLAN, profile: { subscription_status: 'pending_authorization', trial_started_at: null },
    })
    expect(patch).toMatchObject({ subscription_status: 'trialing', plan_tier: 'individual_pro', member_cap: 1 })
    expect(patch?.trial_started_at).toBe(NOW.toISOString())
    expect(patch?.trial_ends_at).toBe('2026-01-08T00:00:00.000Z')
    expect(patch?.first_charge_due_at).toBe(patch?.trial_ends_at)
  })

  it('is a no-op for someone who has already trialed before (prevents trial farming)', () => {
    const patch = computeIndividualSubscriptionPatch({
      eventType: 'subscription.authenticated', now: NOW, paidCount: null, subCurrentStart: null, subCurrentEnd: null,
      plan: PLAN, profile: { subscription_status: 'pending_authorization', trial_started_at: '2025-06-01T00:00:00Z' },
    })
    expect(patch).toBeNull()
  })

  it('is a no-op if the plan cannot be resolved', () => {
    const patch = computeIndividualSubscriptionPatch({
      eventType: 'subscription.authenticated', now: NOW, paidCount: null, subCurrentStart: null, subCurrentEnd: null,
      plan: null, profile: { subscription_status: 'pending_authorization', trial_started_at: null },
    })
    expect(patch).toBeNull()
  })
})

describe('computeIndividualSubscriptionPatch — activated/charged/resumed', () => {
  it('is a no-op when no real charge has happened yet (paid_count 0 or missing)', () => {
    const patch = computeIndividualSubscriptionPatch({
      eventType: 'subscription.activated', now: NOW, paidCount: 0, subCurrentStart: null, subCurrentEnd: null,
      plan: PLAN, profile: { subscription_status: 'trialing', trial_started_at: '2026-01-01T00:00:00Z' },
    })
    expect(patch).toBeNull()
  })

  it('converts a trial to active on its first real charge (paid_count === 1) — Phase 6 Part 13', () => {
    const patch = computeIndividualSubscriptionPatch({
      eventType: 'subscription.charged', now: NOW, paidCount: 1, subCurrentStart: 1768521600, subCurrentEnd: 1771200000,
      plan: PLAN, profile: { subscription_status: 'trialing', trial_started_at: '2026-01-01T00:00:00Z' },
    })
    expect(patch?.subscription_status).toBe('active')
    expect(patch?.plan_tier).toBe('individual_pro')
    expect(patch?.current_period_start).toBeTruthy()
    expect(patch?.current_period_end).toBeTruthy()
  })

  it('treats paid_count > 1 as an ordinary renewal, not a second conversion', () => {
    const patch = computeIndividualSubscriptionPatch({
      eventType: 'subscription.charged', now: NOW, paidCount: 3, subCurrentStart: 1768521600, subCurrentEnd: 1771200000,
      plan: PLAN, profile: { subscription_status: 'active', trial_started_at: '2025-11-01T00:00:00Z' },
    })
    expect(patch?.subscription_status).toBe('active')
  })
})

describe('computeIndividualSubscriptionPatch — pending/halted (go-live Part 10 grace)', () => {
  it('maps to past_due and stamps past_due_since on first entry', () => {
    const patch = computeIndividualSubscriptionPatch({
      eventType: 'subscription.halted', now: NOW, paidCount: 2, subCurrentStart: null, subCurrentEnd: null,
      plan: PLAN, profile: { subscription_status: 'active', trial_started_at: '2025-11-01T00:00:00Z' },
    })
    expect(patch).toEqual({ subscription_status: 'past_due', past_due_since: NOW.toISOString() })
  })

  it('preserves the original past_due_since on a repeated pending/halted event (never resets the grace clock)', () => {
    const original = '2025-12-20T00:00:00Z'
    const patch = computeIndividualSubscriptionPatch({
      eventType: 'subscription.pending', now: NOW, paidCount: 2, subCurrentStart: null, subCurrentEnd: null,
      plan: PLAN, profile: { subscription_status: 'past_due', trial_started_at: '2025-11-01T00:00:00Z', past_due_since: original },
    })
    expect(patch).toEqual({ subscription_status: 'past_due', past_due_since: original })
  })

  it('clears past_due_since when a later charge recovers the subscription (Part 10 recovery)', () => {
    const patch = computeIndividualSubscriptionPatch({
      eventType: 'subscription.charged', now: NOW, paidCount: 5, subCurrentStart: 1768521600, subCurrentEnd: 1771200000,
      plan: PLAN, profile: { subscription_status: 'past_due', trial_started_at: '2025-11-01T00:00:00Z', past_due_since: '2025-12-20T00:00:00Z' },
    })
    expect(patch?.subscription_status).toBe('active')
    expect(patch?.past_due_since).toBeNull()
  })
})

describe('computeIndividualSubscriptionPatch — cancelled/completed', () => {
  it('maps a cancellation during an active trial to trial_cancelled (access continues to trial_ends_at)', () => {
    const patch = computeIndividualSubscriptionPatch({
      eventType: 'subscription.cancelled', now: NOW, paidCount: 0, subCurrentStart: null, subCurrentEnd: null,
      plan: PLAN, profile: { subscription_status: 'trialing', trial_started_at: '2026-01-01T00:00:00Z' },
    })
    expect(patch?.subscription_status).toBe('trial_cancelled')
    expect(patch?.cancelled_at).toBe(NOW.toISOString())
  })

  it('maps a cancellation of an active paid subscription to cancelled', () => {
    const patch = computeIndividualSubscriptionPatch({
      eventType: 'subscription.completed', now: NOW, paidCount: 4, subCurrentStart: null, subCurrentEnd: null,
      plan: PLAN, profile: { subscription_status: 'active', trial_started_at: '2025-11-01T00:00:00Z' },
    })
    expect(patch?.subscription_status).toBe('cancelled')
  })
})

describe('computeIndividualSubscriptionPatch — unrecognized event', () => {
  it('returns null rather than guessing', () => {
    const patch = computeIndividualSubscriptionPatch({
      eventType: 'subscription.updated', now: NOW, paidCount: 1, subCurrentStart: null, subCurrentEnd: null,
      plan: PLAN, profile: { subscription_status: 'active', trial_started_at: null },
    })
    expect(patch).toBeNull()
  })
})

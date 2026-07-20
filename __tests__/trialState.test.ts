import { describe, it, expect } from 'vitest'
import {
  hasEverTrialed, computeTrialEndDate, getEffectiveEntitlementTier, hasActiveTrialAccess,
  shouldSendDay5Reminder, shouldSendDay6Reminder, isFirstCharge,
  isPastDueGraceActive, canStartIndividualCheckout,
} from '@/lib/individual/trialState'

describe('hasEverTrialed', () => {
  it('is false when trial_started_at was never set', () => {
    expect(hasEverTrialed({ trial_started_at: null })).toBe(false)
  })
  it('is true once trial_started_at is set, permanently (Phase 6 Part 7)', () => {
    expect(hasEverTrialed({ trial_started_at: '2026-01-01T00:00:00Z' })).toBe(true)
  })
})

describe('computeTrialEndDate — Phase 6.7 Part 2/5 (7-day trial)', () => {
  it('is exactly 7 days after the start', () => {
    const start = new Date('2026-01-01T00:00:00Z')
    const end = computeTrialEndDate(start)
    expect(end.toISOString()).toBe('2026-01-08T00:00:00.000Z')
  })
  it('is not 15 days (no active legacy 15-day logic) and not 3 days (no active legacy 3-day logic)', () => {
    const start = new Date('2026-01-01T00:00:00Z')
    const end = computeTrialEndDate(start)
    expect(end.toISOString()).not.toBe('2026-01-16T00:00:00.000Z') // old 15-day value
    expect(end.toISOString()).not.toBe('2026-01-04T00:00:00.000Z') // a 3-day value
  })
})

describe('getEffectiveEntitlementTier — Phase 6.7 Part 4 (trial entitlement is ALWAYS Starter)', () => {
  it('grants Starter during trial when Starter was selected', () => {
    expect(getEffectiveEntitlementTier({ subscription_status: 'trialing', plan_tier: 'individual_solo' })).toBe('individual_solo')
  })
  it('grants ONLY Starter during trial even when Pro was selected — selected plan is never conflated with trial entitlement', () => {
    expect(getEffectiveEntitlementTier({ subscription_status: 'trialing', plan_tier: 'individual_pro' })).toBe('individual_solo')
  })
  it('grants ONLY Starter during trial even when Elite was selected', () => {
    expect(getEffectiveEntitlementTier({ subscription_status: 'trialing', plan_tier: 'individual_elite' })).toBe('individual_solo')
  })
  it('a cancelled-during-trial state also stays Starter-only, regardless of the selected plan (access continues to trial_ends_at)', () => {
    expect(getEffectiveEntitlementTier({ subscription_status: 'trial_cancelled', plan_tier: 'individual_elite' })).toBe('individual_solo')
  })
  it('returns the SELECTED plan tier once active (post-conversion) — this is the one place selected plan becomes the effective tier', () => {
    expect(getEffectiveEntitlementTier({ subscription_status: 'active', plan_tier: 'individual_pro' })).toBe('individual_pro')
    expect(getEffectiveEntitlementTier({ subscription_status: 'active', plan_tier: 'individual_elite' })).toBe('individual_elite')
    expect(getEffectiveEntitlementTier({ subscription_status: 'active', plan_tier: 'individual_solo' })).toBe('individual_solo')
  })
  it('returns the plan tier for past_due WITHIN the 3-day grace window (an already-active paid subscription)', () => {
    const now = new Date('2026-01-10T00:00:00Z')
    expect(getEffectiveEntitlementTier(
      { subscription_status: 'past_due', plan_tier: 'individual_solo', past_due_since: '2026-01-08T00:00:00Z' },
      now,
    )).toBe('individual_solo')
  })
  it('returns null for past_due AFTER the 3-day grace window (entitlements pause)', () => {
    const now = new Date('2026-01-12T00:00:01Z') // > 3 days after past_due_since
    expect(getEffectiveEntitlementTier(
      { subscription_status: 'past_due', plan_tier: 'individual_solo', past_due_since: '2026-01-08T00:00:00Z' },
      now,
    )).toBeNull()
  })
  it('is lenient for a legacy past_due row with no past_due_since (grants, never wrongly cuts off)', () => {
    expect(getEffectiveEntitlementTier({ subscription_status: 'past_due', plan_tier: 'individual_solo', past_due_since: null }))
      .toBe('individual_solo')
  })
  it('returns null for inactive/free, cancelled, expired, or pending authorization', () => {
    expect(getEffectiveEntitlementTier({ subscription_status: 'inactive', plan_tier: 'free' })).toBeNull()
    expect(getEffectiveEntitlementTier({ subscription_status: 'cancelled', plan_tier: 'individual_pro' })).toBeNull()
    expect(getEffectiveEntitlementTier({ subscription_status: 'expired', plan_tier: 'individual_pro' })).toBeNull()
    expect(getEffectiveEntitlementTier({ subscription_status: 'pending_authorization', plan_tier: 'individual_pro' })).toBeNull()
  })
})

describe('hasActiveTrialAccess — Phase 6 Part 8', () => {
  const now = new Date('2026-01-05T00:00:00Z')
  it('is true while trialing and before trial_ends_at', () => {
    expect(hasActiveTrialAccess({ subscription_status: 'trialing', trial_ends_at: '2026-01-08T00:00:00Z' }, now)).toBe(true)
  })
  it('is true for a cancelled trial still before trial_ends_at — cancelling never revokes early', () => {
    expect(hasActiveTrialAccess({ subscription_status: 'trial_cancelled', trial_ends_at: '2026-01-08T00:00:00Z' }, now)).toBe(true)
  })
  it('is false once past trial_ends_at, cancelled or not', () => {
    expect(hasActiveTrialAccess({ subscription_status: 'trial_cancelled', trial_ends_at: '2026-01-02T00:00:00Z' }, now)).toBe(false)
  })
  it('is false for a non-trial status entirely', () => {
    expect(hasActiveTrialAccess({ subscription_status: 'active', trial_ends_at: '2026-01-08T00:00:00Z' }, now)).toBe(false)
  })
})

describe('shouldSendDay5Reminder / shouldSendDay6Reminder — Phase 6.7 Part 7/8 (replaces Day 13/14 for the 7-day trial)', () => {
  const trialEndsAt = '2026-01-08T00:00:00Z' // day 7 midnight, for a trial that started 2026-01-01
  const base = { subscription_status: 'trialing', plan_tier: 'individual_pro', trial_started_at: '2026-01-01T00:00:00Z', trial_ends_at: trialEndsAt, day_5_reminder_sent_at: null, day_6_reminder_sent_at: null }

  it('day 5 becomes eligible exactly 2 days before trial_ends_at', () => {
    expect(shouldSendDay5Reminder(base, new Date('2026-01-05T23:59:00Z'))).toBe(false)
    expect(shouldSendDay5Reminder(base, new Date('2026-01-06T00:00:00Z'))).toBe(true)
  })

  it('day 6 becomes eligible exactly 1 day before trial_ends_at', () => {
    expect(shouldSendDay6Reminder(base, new Date('2026-01-06T23:59:00Z'))).toBe(false)
    expect(shouldSendDay6Reminder(base, new Date('2026-01-07T00:00:00Z'))).toBe(true)
  })

  it('is never eligible twice — a reminder already sent is never re-sent (idempotent)', () => {
    const alreadySent = { ...base, day_5_reminder_sent_at: '2026-01-06T00:05:00Z' }
    expect(shouldSendDay5Reminder(alreadySent, new Date('2026-01-07T00:00:00Z'))).toBe(false)
  })

  it('never fires for a cancelled trial — "cancelled trial not incorrectly reminded as converting"', () => {
    const cancelled = { ...base, subscription_status: 'trial_cancelled' }
    expect(shouldSendDay5Reminder(cancelled, new Date('2026-01-07T00:00:00Z'))).toBe(false)
    expect(shouldSendDay6Reminder(cancelled, new Date('2026-01-07T00:00:00Z'))).toBe(false)
  })

  it('never fires once already converted to active — an already-paid user is not sent a trial-ending reminder', () => {
    const active = { ...base, subscription_status: 'active' }
    expect(shouldSendDay5Reminder(active, new Date('2026-01-07T00:00:00Z'))).toBe(false)
    expect(shouldSendDay6Reminder(active, new Date('2026-01-07T00:00:00Z'))).toBe(false)
  })
})

describe('isFirstCharge', () => {
  it('is true only for paid_count === 1', () => {
    expect(isFirstCharge(1)).toBe(true)
    expect(isFirstCharge(0)).toBe(false)
    expect(isFirstCharge(2)).toBe(false)
    expect(isFirstCharge(null)).toBe(false)
    expect(isFirstCharge(undefined)).toBe(false)
  })
})

describe('isPastDueGraceActive — go-live Part 10 (3-day grace)', () => {
  it('is true within 3 days of past_due_since', () => {
    expect(isPastDueGraceActive({ past_due_since: '2026-01-08T00:00:00Z' }, new Date('2026-01-10T12:00:00Z'))).toBe(true)
  })
  it('is true exactly at the boundary minus a moment, false once 3 days elapse', () => {
    expect(isPastDueGraceActive({ past_due_since: '2026-01-08T00:00:00Z' }, new Date('2026-01-10T23:59:59Z'))).toBe(true)
    expect(isPastDueGraceActive({ past_due_since: '2026-01-08T00:00:00Z' }, new Date('2026-01-11T00:00:01Z'))).toBe(false)
  })
  it('is lenient (true) when past_due_since is missing', () => {
    expect(isPastDueGraceActive({ past_due_since: null }, new Date())).toBe(true)
    expect(isPastDueGraceActive({ past_due_since: undefined }, new Date())).toBe(true)
  })
})

describe('canStartIndividualCheckout — go-live Part 11 (no duplicate subscription)', () => {
  it('allows a first-time / terminal-state person to start checkout', () => {
    expect(canStartIndividualCheckout({ subscription_status: 'inactive', razorpay_subscription_id: null }).allowed).toBe(true)
    expect(canStartIndividualCheckout({ subscription_status: 'cancelled', razorpay_subscription_id: 'sub_x' }).allowed).toBe(true)
    expect(canStartIndividualCheckout({ subscription_status: 'expired', razorpay_subscription_id: 'sub_x' }).allowed).toBe(true)
  })
  it('blocks a trialing person with a trial-specific message', () => {
    const r = canStartIndividualCheckout({ subscription_status: 'trialing', razorpay_subscription_id: 'sub_x' })
    expect(r.allowed).toBe(false)
    expect(r.reason).toBe('trial_in_progress')
  })
  it('blocks pending_authorization (checkout already opened) so a second is never created', () => {
    expect(canStartIndividualCheckout({ subscription_status: 'pending_authorization', razorpay_subscription_id: 'sub_x' }).allowed).toBe(false)
  })
  it('blocks an active/past_due person with the next-cycle message', () => {
    const active = canStartIndividualCheckout({ subscription_status: 'active', razorpay_subscription_id: 'sub_x' })
    expect(active.allowed).toBe(false)
    expect(active.reason).toBe('already_subscribed')
    expect(canStartIndividualCheckout({ subscription_status: 'past_due', razorpay_subscription_id: 'sub_x' }).allowed).toBe(false)
  })
  it('allows if a non-terminal status somehow has no subscription id on file (nothing to duplicate)', () => {
    expect(canStartIndividualCheckout({ subscription_status: 'active', razorpay_subscription_id: null }).allowed).toBe(true)
  })
})

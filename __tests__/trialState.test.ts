import { describe, it, expect } from 'vitest'
import {
  hasEverTrialed, computeTrialEndDate, getEffectiveEntitlementTier, hasActiveTrialAccess,
  shouldSendDay13Reminder, shouldSendDay14Reminder, isFirstCharge,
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

describe('computeTrialEndDate', () => {
  it('is exactly 15 days after the start', () => {
    const start = new Date('2026-01-01T00:00:00Z')
    const end = computeTrialEndDate(start)
    expect(end.toISOString()).toBe('2026-01-16T00:00:00.000Z')
  })
})

describe('getEffectiveEntitlementTier', () => {
  it('returns the plan tier while trialing', () => {
    expect(getEffectiveEntitlementTier({ subscription_status: 'trialing', plan_tier: 'individual_pro' })).toBe('individual_pro')
  })
  it('returns the plan tier while active', () => {
    expect(getEffectiveEntitlementTier({ subscription_status: 'active', plan_tier: 'individual_elite' })).toBe('individual_elite')
  })
  it('returns the plan tier for past_due WITHIN the 3-day grace window', () => {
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
  it('still returns the tier for a cancelled-during-trial state (access continues to trial_ends_at)', () => {
    expect(getEffectiveEntitlementTier({ subscription_status: 'trial_cancelled', plan_tier: 'individual_pro' })).toBe('individual_pro')
  })
  it('returns null for inactive/free, cancelled, expired, or pending authorization', () => {
    expect(getEffectiveEntitlementTier({ subscription_status: 'inactive', plan_tier: 'free' })).toBeNull()
    expect(getEffectiveEntitlementTier({ subscription_status: 'cancelled', plan_tier: 'individual_pro' })).toBeNull()
    expect(getEffectiveEntitlementTier({ subscription_status: 'expired', plan_tier: 'individual_pro' })).toBeNull()
    expect(getEffectiveEntitlementTier({ subscription_status: 'pending_authorization', plan_tier: 'individual_pro' })).toBeNull()
  })
})

describe('hasActiveTrialAccess — Phase 6 Part 8', () => {
  const now = new Date('2026-01-10T00:00:00Z')
  it('is true while trialing and before trial_ends_at', () => {
    expect(hasActiveTrialAccess({ subscription_status: 'trialing', trial_ends_at: '2026-01-16T00:00:00Z' }, now)).toBe(true)
  })
  it('is true for a cancelled trial still before trial_ends_at — cancelling never revokes early', () => {
    expect(hasActiveTrialAccess({ subscription_status: 'trial_cancelled', trial_ends_at: '2026-01-16T00:00:00Z' }, now)).toBe(true)
  })
  it('is false once past trial_ends_at, cancelled or not', () => {
    expect(hasActiveTrialAccess({ subscription_status: 'trial_cancelled', trial_ends_at: '2026-01-05T00:00:00Z' }, now)).toBe(false)
  })
  it('is false for a non-trial status entirely', () => {
    expect(hasActiveTrialAccess({ subscription_status: 'active', trial_ends_at: '2026-01-16T00:00:00Z' }, now)).toBe(false)
  })
})

describe('shouldSendDay13Reminder / shouldSendDay14Reminder — Phase 6 Part 9/10/11', () => {
  const trialEndsAt = '2026-01-16T00:00:00Z' // day 15 midnight
  const base = { subscription_status: 'trialing', plan_tier: 'individual_pro', trial_started_at: '2026-01-01T00:00:00Z', trial_ends_at: trialEndsAt, day_13_reminder_sent_at: null, day_14_reminder_sent_at: null }

  it('day 13 becomes eligible exactly 2 days before trial_ends_at', () => {
    expect(shouldSendDay13Reminder(base, new Date('2026-01-13T23:59:00Z'))).toBe(false)
    expect(shouldSendDay13Reminder(base, new Date('2026-01-14T00:00:00Z'))).toBe(true)
  })

  it('day 14 becomes eligible exactly 1 day before trial_ends_at', () => {
    expect(shouldSendDay14Reminder(base, new Date('2026-01-14T23:59:00Z'))).toBe(false)
    expect(shouldSendDay14Reminder(base, new Date('2026-01-15T00:00:00Z'))).toBe(true)
  })

  it('is never eligible twice — a reminder already sent is never re-sent (idempotent)', () => {
    const alreadySent = { ...base, day_13_reminder_sent_at: '2026-01-14T00:05:00Z' }
    expect(shouldSendDay13Reminder(alreadySent, new Date('2026-01-15T00:00:00Z'))).toBe(false)
  })

  it('never fires for a cancelled trial — "cancelled trial not incorrectly reminded as converting"', () => {
    const cancelled = { ...base, subscription_status: 'trial_cancelled' }
    expect(shouldSendDay13Reminder(cancelled, new Date('2026-01-15T00:00:00Z'))).toBe(false)
    expect(shouldSendDay14Reminder(cancelled, new Date('2026-01-15T00:00:00Z'))).toBe(false)
  })

  it('never fires once already converted to active', () => {
    const active = { ...base, subscription_status: 'active' }
    expect(shouldSendDay13Reminder(active, new Date('2026-01-15T00:00:00Z'))).toBe(false)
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

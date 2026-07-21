import { describe, it, expect } from 'vitest'
import {
  hasEverTrialed, computeTrialEndDate, getEffectiveEntitlementTier, hasActiveTrialAccess,
  shouldSendDay5Reminder, shouldSendDay6Reminder, isFirstCharge,
  isPastDueGraceActive, canStartIndividualCheckout, hasFullIndividualEntitlement,
  hasActiveComplimentaryAccess,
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
  const now = new Date('2026-01-05T00:00:00Z')
  const futureTrialEnd = '2026-01-08T00:00:00Z' // still in the future relative to `now`

  it('grants Starter during trial when Starter was selected', () => {
    expect(getEffectiveEntitlementTier({ subscription_status: 'trialing', plan_tier: 'individual_solo', trial_ends_at: futureTrialEnd }, now)).toBe('individual_solo')
  })
  it('grants ONLY Starter during trial even when Pro was selected — selected plan is never conflated with trial entitlement', () => {
    expect(getEffectiveEntitlementTier({ subscription_status: 'trialing', plan_tier: 'individual_pro', trial_ends_at: futureTrialEnd }, now)).toBe('individual_solo')
  })
  it('grants ONLY Starter during trial even when Elite was selected', () => {
    expect(getEffectiveEntitlementTier({ subscription_status: 'trialing', plan_tier: 'individual_elite', trial_ends_at: futureTrialEnd }, now)).toBe('individual_solo')
  })
  it('a cancelled-during-trial state also stays Starter-only, regardless of the selected plan (access continues to trial_ends_at)', () => {
    expect(getEffectiveEntitlementTier({ subscription_status: 'trial_cancelled', plan_tier: 'individual_elite', trial_ends_at: futureTrialEnd }, now)).toBe('individual_solo')
  })
  it('returns the SELECTED plan tier once active (post-conversion) — this is the one place selected plan becomes the effective tier', () => {
    expect(getEffectiveEntitlementTier({ subscription_status: 'active', plan_tier: 'individual_pro', trial_ends_at: null })).toBe('individual_pro')
    expect(getEffectiveEntitlementTier({ subscription_status: 'active', plan_tier: 'individual_elite', trial_ends_at: null })).toBe('individual_elite')
    expect(getEffectiveEntitlementTier({ subscription_status: 'active', plan_tier: 'individual_solo', trial_ends_at: null })).toBe('individual_solo')
  })
  it('returns the plan tier for past_due WITHIN the 3-day grace window (an already-active paid subscription)', () => {
    const graceNow = new Date('2026-01-10T00:00:00Z')
    expect(getEffectiveEntitlementTier(
      { subscription_status: 'past_due', plan_tier: 'individual_solo', trial_ends_at: null, past_due_since: '2026-01-08T00:00:00Z' },
      graceNow,
    )).toBe('individual_solo')
  })
  it('returns null for past_due AFTER the 3-day grace window (entitlements pause)', () => {
    const afterGrace = new Date('2026-01-12T00:00:01Z') // > 3 days after past_due_since
    expect(getEffectiveEntitlementTier(
      { subscription_status: 'past_due', plan_tier: 'individual_solo', trial_ends_at: null, past_due_since: '2026-01-08T00:00:00Z' },
      afterGrace,
    )).toBeNull()
  })
  it('is lenient for a legacy past_due row with no past_due_since (grants, never wrongly cuts off)', () => {
    expect(getEffectiveEntitlementTier({ subscription_status: 'past_due', plan_tier: 'individual_solo', trial_ends_at: null, past_due_since: null }))
      .toBe('individual_solo')
  })
  it('returns null for inactive/free, cancelled, expired, or pending authorization', () => {
    expect(getEffectiveEntitlementTier({ subscription_status: 'inactive', plan_tier: 'free', trial_ends_at: null })).toBeNull()
    expect(getEffectiveEntitlementTier({ subscription_status: 'cancelled', plan_tier: 'individual_pro', trial_ends_at: null })).toBeNull()
    expect(getEffectiveEntitlementTier({ subscription_status: 'expired', plan_tier: 'individual_pro', trial_ends_at: null })).toBeNull()
    expect(getEffectiveEntitlementTier({ subscription_status: 'pending_authorization', plan_tier: 'individual_pro', trial_ends_at: null })).toBeNull()
  })

  // Phase 7 Part 2 hotfix — a `trialing`/`trial_cancelled` row whose
  // trial_ends_at has already passed (the brief window before the
  // conversion webhook flips subscription_status) must never read as
  // entitled, even though the raw status string still says "trialing."
  it('returns null once trial_ends_at has passed, even though subscription_status still reads trialing', () => {
    const pastTrialEnd = '2026-01-01T00:00:00Z' // before `now`
    expect(getEffectiveEntitlementTier({ subscription_status: 'trialing', plan_tier: 'individual_pro', trial_ends_at: pastTrialEnd }, now)).toBeNull()
  })
  it('returns null once trial_ends_at has passed for a cancelled trial too', () => {
    const pastTrialEnd = '2026-01-01T00:00:00Z'
    expect(getEffectiveEntitlementTier({ subscription_status: 'trial_cancelled', plan_tier: 'individual_pro', trial_ends_at: pastTrialEnd }, now)).toBeNull()
  })
})

describe('hasFullIndividualEntitlement — Phase 7 Part 2 (the one authoritative VYRA/access gate)', () => {
  const now = new Date('2026-01-05T00:00:00Z')
  const futureTrialEnd = '2026-01-08T00:00:00Z'
  const pastTrialEnd = '2026-01-01T00:00:00Z'

  it('allowed — active 7-day trial (in progress, not yet ended)', () => {
    expect(hasFullIndividualEntitlement({ subscription_status: 'trialing', plan_tier: 'individual_pro', trial_ends_at: futureTrialEnd }, now)).toBe(true)
  })
  it('allowed — trial cancelled but still within trial_ends_at', () => {
    expect(hasFullIndividualEntitlement({ subscription_status: 'trial_cancelled', plan_tier: 'individual_pro', trial_ends_at: futureTrialEnd }, now)).toBe(true)
  })
  it('allowed — active paid subscription', () => {
    expect(hasFullIndividualEntitlement({ subscription_status: 'active', plan_tier: 'individual_elite', trial_ends_at: null }, now)).toBe(true)
  })
  it('allowed — past_due within the 3-day grace period', () => {
    const graceNow = new Date('2026-01-10T00:00:00Z')
    expect(hasFullIndividualEntitlement({ subscription_status: 'past_due', plan_tier: 'individual_solo', trial_ends_at: null, past_due_since: '2026-01-08T00:00:00Z' }, graceNow)).toBe(true)
  })
  it('denied — past_due after the 3-day grace period', () => {
    const afterGrace = new Date('2026-01-12T00:00:01Z')
    expect(hasFullIndividualEntitlement({ subscription_status: 'past_due', plan_tier: 'individual_solo', trial_ends_at: null, past_due_since: '2026-01-08T00:00:00Z' }, afterGrace)).toBe(false)
  })
  it('denied — inactive (free preview, never subscribed)', () => {
    expect(hasFullIndividualEntitlement({ subscription_status: 'inactive', plan_tier: 'free', trial_ends_at: null }, now)).toBe(false)
  })
  it('denied — trial expired (trial_ends_at passed, regardless of stale subscription_status)', () => {
    expect(hasFullIndividualEntitlement({ subscription_status: 'trialing', plan_tier: 'individual_pro', trial_ends_at: pastTrialEnd }, now)).toBe(false)
  })
  it('denied — cancelled after the access period ends', () => {
    expect(hasFullIndividualEntitlement({ subscription_status: 'trial_cancelled', plan_tier: 'individual_pro', trial_ends_at: pastTrialEnd }, now)).toBe(false)
    expect(hasFullIndividualEntitlement({ subscription_status: 'cancelled', plan_tier: 'individual_pro', trial_ends_at: null }, now)).toBe(false)
  })
  it('denied — paid subscription expired', () => {
    expect(hasFullIndividualEntitlement({ subscription_status: 'expired', plan_tier: 'individual_pro', trial_ends_at: null }, now)).toBe(false)
  })
  it('denied — pending authorization (checkout started, not yet confirmed)', () => {
    expect(hasFullIndividualEntitlement({ subscription_status: 'pending_authorization', plan_tier: 'individual_pro', trial_ends_at: null }, now)).toBe(false)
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

  // Phase 7 Part 19 — a trial stuck in `trialing` well past its own
  // trial_ends_at (a stalled/failed conversion webhook) must never receive a
  // stale reminder, no matter how long ago the trial actually ended.
  it('never fires once trial_ends_at has already passed, even if no reminder was ever sent (expired trial)', () => {
    const wayPastEnd = new Date('2026-03-01T00:00:00Z') // long after trialEndsAt (2026-01-08)
    expect(shouldSendDay5Reminder(base, wayPastEnd)).toBe(false)
    expect(shouldSendDay6Reminder(base, wayPastEnd)).toBe(false)
  })
  it('does not fire exactly at or after trial_ends_at', () => {
    expect(shouldSendDay6Reminder(base, new Date(trialEndsAt))).toBe(false)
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

describe('hasActiveComplimentaryAccess — hand-granted gifts (e.g. influencer access)', () => {
  const now = new Date('2026-01-05T00:00:00Z')
  it('is true while complimentary_expires_at is still in the future', () => {
    expect(hasActiveComplimentaryAccess({ complimentary_expires_at: '2026-01-20T00:00:00Z' }, now)).toBe(true)
  })
  it('is false once complimentary_expires_at has passed', () => {
    expect(hasActiveComplimentaryAccess({ complimentary_expires_at: '2026-01-01T00:00:00Z' }, now)).toBe(false)
  })
  it('is false when never granted (null/undefined)', () => {
    expect(hasActiveComplimentaryAccess({ complimentary_expires_at: null }, now)).toBe(false)
    expect(hasActiveComplimentaryAccess({ complimentary_expires_at: undefined }, now)).toBe(false)
  })
})

describe('getEffectiveEntitlementTier / hasFullIndividualEntitlement — complimentary access is a THIRD, independent path', () => {
  const now = new Date('2026-01-05T00:00:00Z')
  const futureExpiry = '2026-01-20T00:00:00Z'
  const pastExpiry = '2026-01-01T00:00:00Z'

  it('grants the granted plan_tier (e.g. Elite) while subscription_status is inactive and there is no trial — unlike the trial, complimentary access is NOT forced to Starter', () => {
    expect(getEffectiveEntitlementTier(
      { subscription_status: 'inactive', plan_tier: 'individual_elite', trial_ends_at: null, complimentary_expires_at: futureExpiry },
      now,
    )).toBe('individual_elite')
  })
  it('reverts to null (the normal non-entitled free preview) once complimentary_expires_at has passed, with no other field changed', () => {
    expect(getEffectiveEntitlementTier(
      { subscription_status: 'inactive', plan_tier: 'individual_elite', trial_ends_at: null, complimentary_expires_at: pastExpiry },
      now,
    )).toBeNull()
  })
  it('takes priority over a stale/irrelevant subscription_status — checked before the trial/active/past_due branches', () => {
    expect(getEffectiveEntitlementTier(
      { subscription_status: 'cancelled', plan_tier: 'individual_elite', trial_ends_at: null, complimentary_expires_at: futureExpiry },
      now,
    )).toBe('individual_elite')
  })
  it('hasFullIndividualEntitlement agrees: true during the window, false after', () => {
    expect(hasFullIndividualEntitlement({ subscription_status: 'inactive', plan_tier: 'individual_elite', trial_ends_at: null, complimentary_expires_at: futureExpiry }, now)).toBe(true)
    expect(hasFullIndividualEntitlement({ subscription_status: 'inactive', plan_tier: 'individual_elite', trial_ends_at: null, complimentary_expires_at: pastExpiry }, now)).toBe(false)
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

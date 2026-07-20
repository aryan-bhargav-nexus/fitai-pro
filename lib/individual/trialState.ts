// Vytal Individual — Phase 6 Part 5/7/8/9/10: pure trial/subscription state
// logic. Every function takes its inputs explicitly (including `now`) so
// this is fully testable without mocking the system clock or a database.
//
// Server state (profiles.subscription_status, .trial_started_at, etc.) is
// the only authority these functions ever reason about — nothing here
// trusts anything a client could claim.

import {
  TRIAL_LENGTH_DAYS,
  PAST_DUE_GRACE_DAYS,
  ACTIVE_INDIVIDUAL_SUB_STATUSES,
  type SubscriptionStatus,
} from '@/lib/billing/plans'

const DAY_MS = 86_400_000

export interface TrialProfileState {
  subscription_status: SubscriptionStatus | string | null
  plan_tier: string | null
  trial_started_at: string | null
  trial_ends_at: string | null
  day_13_reminder_sent_at: string | null
  day_14_reminder_sent_at: string | null
  // Production go-live Part 10 — when the subscription entered past_due, or
  // null if it isn't/was never past_due. Drives the fixed grace window below.
  past_due_since?: string | null
}

// Phase 6 Part 7: a person may trial exactly once, ever — this is the
// server-side check (trial_started_at is set once, by the webhook, and
// never cleared), not a client-trusted flag.
export const hasEverTrialed = (profile: Pick<TrialProfileState, 'trial_started_at'>): boolean =>
  profile.trial_started_at != null

export const computeTrialEndDate = (startedAt: Date): Date =>
  new Date(startedAt.getTime() + TRIAL_LENGTH_DAYS * DAY_MS)

// Production go-live Part 10 — is a past_due subscription still inside its
// fixed grace window? True (full access retained) for the first
// PAST_DUE_GRACE_DAYS after past_due_since; false once the window has closed
// (premium entitlements pause). If past_due_since is missing (legacy rows
// written before this column existed), we err toward the person and grant
// access rather than silently cutting them off on a data gap.
export function isPastDueGraceActive(
  profile: Pick<TrialProfileState, 'past_due_since'>,
  now: Date,
): boolean {
  if (!profile.past_due_since) return true
  const graceEnds = new Date(profile.past_due_since).getTime() + PAST_DUE_GRACE_DAYS * DAY_MS
  return now.getTime() < graceEnds
}

// Phase 6 Part 7 / go-live Part 10: during the trial, the person gets the
// full entitlement of the tier they selected — this is the single place that
// "which tier's limits currently apply" is decided, so entitlement checks,
// the Subscription UI, and reminder copy can never disagree. For past_due it
// now grants the tier ONLY within the 3-day grace window, then returns null
// (entitlements pause — data is never touched, only enforcement).
export function getEffectiveEntitlementTier(
  profile: Pick<TrialProfileState, 'subscription_status' | 'plan_tier' | 'past_due_since'>,
  now: Date = new Date(),
): string | null {
  const status = profile.subscription_status
  if (status === 'trialing' || status === 'trial_cancelled' || status === 'active') {
    return profile.plan_tier
  }
  if (status === 'past_due') {
    return isPastDueGraceActive(profile, now) ? profile.plan_tier : null
  }
  return null
}

// Production go-live Part 11 — a person already in a non-terminal Individual
// subscription state (with a Razorpay subscription on file) must never be
// able to start a SECOND checkout, which would create a duplicate active
// Razorpay subscription and risk a double charge. Pure, server-authoritative
// decision used by /api/razorpay/create-subscription.
export interface CheckoutGuardProfile {
  subscription_status: SubscriptionStatus | string | null
  razorpay_subscription_id: string | null
}
export interface CheckoutGuardResult {
  allowed: boolean
  reason?: 'trial_in_progress' | 'already_subscribed'
  message?: string
}
export function canStartIndividualCheckout(profile: CheckoutGuardProfile): CheckoutGuardResult {
  const status = (profile.subscription_status || '') as SubscriptionStatus
  const hasExisting = Boolean(profile.razorpay_subscription_id)
  if (hasExisting && ACTIVE_INDIVIDUAL_SUB_STATUSES.includes(status)) {
    if (status === 'trialing' || status === 'trial_cancelled' || status === 'pending_authorization') {
      return {
        allowed: false,
        reason: 'trial_in_progress',
        message: 'You can change your plan once your trial ends.',
      }
    }
    return {
      allowed: false,
      reason: 'already_subscribed',
      message: 'You already have an active subscription. Plan changes take effect from your next billing cycle — cancel first if you want to switch now.',
    }
  }
  return { allowed: true }
}

// Phase 6 Part 8: cancelling during the trial keeps access through the
// original, disclosed trial_ends_at — never revoked immediately, never
// extended either.
export function hasActiveTrialAccess(
  profile: Pick<TrialProfileState, 'subscription_status' | 'trial_ends_at'>,
  now: Date,
): boolean {
  if (profile.subscription_status !== 'trialing' && profile.subscription_status !== 'trial_cancelled') return false
  if (!profile.trial_ends_at) return false
  return new Date(profile.trial_ends_at).getTime() > now.getTime()
}

// Phase 6 Part 9/10/11: a Day 13/14 reminder is only ever sent to someone
// still on track to convert (`trialing`) — never to a cancelled trial
// (Part 11's "cancelled trial not incorrectly reminded as converting"), and
// never twice (idempotent on the *_reminder_sent_at columns, not on
// whether the cron happens to run twice on the same day).
export function shouldSendDay13Reminder(profile: TrialProfileState, now: Date): boolean {
  if (profile.subscription_status !== 'trialing') return false
  if (profile.day_13_reminder_sent_at) return false
  if (!profile.trial_ends_at) return false
  const day13At = new Date(profile.trial_ends_at).getTime() - 2 * DAY_MS
  return now.getTime() >= day13At
}

export function shouldSendDay14Reminder(profile: TrialProfileState, now: Date): boolean {
  if (profile.subscription_status !== 'trialing') return false
  if (profile.day_14_reminder_sent_at) return false
  if (!profile.trial_ends_at) return false
  const day14At = new Date(profile.trial_ends_at).getTime() - 1 * DAY_MS
  return now.getTime() >= day14At
}

// Phase 6 Part 13: Razorpay's subscription entity carries `paid_count` — the
// number of successful charges so far. The first successful charge (the
// trial → paid conversion moment) is paid_count === 1; every later value is
// an ordinary renewal, never re-treated as a new trial conversion.
export const isFirstCharge = (paidCount: number | null | undefined): boolean => paidCount === 1

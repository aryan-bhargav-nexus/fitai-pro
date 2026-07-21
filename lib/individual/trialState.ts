// Vytal Individual — Phase 6 Part 5/7/8/9/10: pure trial/subscription state
// logic. Every function takes its inputs explicitly (including `now`) so
// this is fully testable without mocking the system clock or a database.
//
// Server state (profiles.subscription_status, .trial_started_at, etc.) is
// the only authority these functions ever reason about — nothing here
// trusts anything a client could claim.

import {
  TRIAL_LENGTH_DAYS,
  TRIAL_ENTITLEMENT_PLAN_KEY,
  PAST_DUE_GRACE_DAYS,
  ACTIVE_INDIVIDUAL_SUB_STATUSES,
  type SubscriptionStatus,
} from '@/lib/billing/plans'

const DAY_MS = 86_400_000

export interface TrialProfileState {
  subscription_status: SubscriptionStatus | string | null
  // The plan selected for POST-TRIAL billing (Starter/Pro/Elite) — never the
  // in-trial entitlement itself (Phase 6.7 Part 4). See
  // getEffectiveEntitlementTier for the tier actually enforced right now.
  plan_tier: string | null
  trial_started_at: string | null
  trial_ends_at: string | null
  day_5_reminder_sent_at: string | null
  day_6_reminder_sent_at: string | null
  // Production go-live Part 10 — when the subscription entered past_due, or
  // null if it isn't/was never past_due. Drives the fixed grace window below.
  past_due_since?: string | null
  // Hand-granted complimentary access (e.g. an influencer gift, granted via
  // supabase/individual-complimentary-access.sql) — a THIRD, independent
  // entitlement path alongside the trial and real billing. Never set by the
  // trial webhook or Razorpay; bounded purely by this timestamp, computed
  // live exactly like trial/past-due access rather than reverted by any
  // scheduled job. See hasActiveComplimentaryAccess below.
  complimentary_expires_at?: string | null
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

// Phase 6.7 Part 4 (superseding Phase 6 Part 7's "full entitlement of the
// selected tier" trial behavior) — this is the single place that "which
// tier's limits currently apply RIGHT NOW" is decided, so entitlement
// checks, the Subscription UI, VYRA gating, and reminder copy can never
// disagree.
//
// The founder's final trial policy: EVERY trial's entitlement is Starter,
// full stop, regardless of which plan (Starter/Pro/Elite) the person
// selected for post-trial billing — `profile.plan_tier` is never read as the
// in-trial entitlement, only as the selected plan once billing is real
// (`active`, or `past_due`'s grace window on an already-active subscription).
// This is what stops a Pro/Elite selection from silently unlocking Pro/Elite
// features during the free trial.
//
// Phase 7 Part 2 hotfix — `trialing`/`trial_cancelled` are now additionally
// bounded by `hasActiveTrialAccess` (i.e. `trial_ends_at` must still be in
// the future). Previously a trial whose `trial_ends_at` had already passed,
// but whose `subscription_status` hadn't yet been flipped by the conversion
// webhook (a real, if normally brief, race — see the `startAt` timing note
// in app/api/razorpay/create-subscription/route.ts), still read as fully
// entitled here. This closes that gap for every consumer of this function at
// once (BCA/regeneration caps, Subscription Settings, and VYRA below) rather
// than requiring each caller to remember to check both fields separately.
export function getEffectiveEntitlementTier(
  profile: Pick<TrialProfileState, 'subscription_status' | 'plan_tier' | 'trial_ends_at' | 'past_due_since' | 'complimentary_expires_at'>,
  now: Date = new Date(),
): string | null {
  // Complimentary access is checked FIRST and independently of
  // subscription_status — a hand-granted gift is deliberately never
  // 'trialing' or 'active' (no trial consumed, no Razorpay subscription), so
  // it must never depend on those branches to grant access. It grants
  // whatever plan_tier was set on the grant (e.g. 'individual_elite'), not
  // the trial's fixed Starter substitution above.
  if (hasActiveComplimentaryAccess(profile, now)) {
    return profile.plan_tier
  }

  const status = profile.subscription_status
  if (status === 'trialing' || status === 'trial_cancelled') {
    return hasActiveTrialAccess(profile, now) ? TRIAL_ENTITLEMENT_PLAN_KEY : null
  }
  if (status === 'active') {
    return profile.plan_tier
  }
  if (status === 'past_due') {
    return isPastDueGraceActive(profile, now) ? profile.plan_tier : null
  }
  return null
}

// Phase 7 Part 2 — the ONE authoritative "does this person have full,
// currently-valid Vytal Individual entitlement" check. Built directly on
// getEffectiveEntitlementTier so it can never drift from what BCA/
// regeneration caps and the Subscription UI already treat as entitled:
// true for an in-progress trial (converting or cancelled-but-not-yet-ended),
// an active paid subscription, or past_due within its grace window; false
// for free-preview, an expired trial, a cancelled/expired subscription, or
// past_due after grace. Every sensitive VYRA endpoint gates on this — never
// on `profiles.audience === 'individual'` alone, which only proves someone
// HAS an Individual context, not that it's currently entitled to anything.
export function hasFullIndividualEntitlement(
  profile: Pick<TrialProfileState, 'subscription_status' | 'plan_tier' | 'trial_ends_at' | 'past_due_since' | 'complimentary_expires_at'>,
  now: Date = new Date(),
): boolean {
  return getEffectiveEntitlementTier(profile, now) !== null
}

// Hand-granted complimentary access (influencer gifts, etc.) — true only
// while complimentary_expires_at is set and still in the future. Once it
// passes, this silently reads false forever after — no row is ever flipped,
// no cron ever runs, exactly like hasActiveTrialAccess/isPastDueGraceActive
// above. Nothing about the grant (plan_tier, access_source, access_type) is
// ever cleared on expiry, so a look back at "what this person was gifted"
// always remains possible — only the LIVE entitlement decision changes.
export function hasActiveComplimentaryAccess(
  profile: Pick<TrialProfileState, 'complimentary_expires_at'>,
  now: Date,
): boolean {
  if (!profile.complimentary_expires_at) return false
  return new Date(profile.complimentary_expires_at).getTime() > now.getTime()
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

// Phase 6 Part 9/10/11, reconciled to the 7-day trial by Phase 6.7 Part 7/8:
// a Day 5/6 reminder is only ever sent to someone still on track to convert
// (`trialing`) — never to a cancelled trial (Part 11's "cancelled trial not
// incorrectly reminded as converting"), and never twice (idempotent on the
// *_reminder_sent_at columns, not on whether the cron happens to run twice
// on the same day). The "N days before trial_ends_at" offsets are invariant
// to trial length — Day 5 is 2 days before end, Day 6 is 1 day before end,
// exactly as Day 13/14 were for the old 15-day trial.
//
// Phase 7 Part 19 hotfix — both are now also bounded ABOVE by trial_ends_at
// itself. Previously a trial stuck in `trialing` well past its own
// trial_ends_at (e.g. a stalled/failed conversion webhook — the same class
// of race documented on getEffectiveEntitlementTier) with no reminder yet
// sent would still fire a stale "ends tomorrow" email indefinitely, no
// matter how long ago the trial actually ended. A reminder now only ever
// fires inside its real window, never after the trial has already ended.
export function shouldSendDay5Reminder(profile: TrialProfileState, now: Date): boolean {
  if (profile.subscription_status !== 'trialing') return false
  if (profile.day_5_reminder_sent_at) return false
  if (!profile.trial_ends_at) return false
  const trialEndsAtMs = new Date(profile.trial_ends_at).getTime()
  if (now.getTime() >= trialEndsAtMs) return false
  const day5At = trialEndsAtMs - 2 * DAY_MS
  return now.getTime() >= day5At
}

export function shouldSendDay6Reminder(profile: TrialProfileState, now: Date): boolean {
  if (profile.subscription_status !== 'trialing') return false
  if (profile.day_6_reminder_sent_at) return false
  if (!profile.trial_ends_at) return false
  const trialEndsAtMs = new Date(profile.trial_ends_at).getTime()
  if (now.getTime() >= trialEndsAtMs) return false
  const day6At = trialEndsAtMs - 1 * DAY_MS
  return now.getTime() >= day6At
}

// Phase 6 Part 13: Razorpay's subscription entity carries `paid_count` — the
// number of successful charges so far. The first successful charge (the
// trial → paid conversion moment) is paid_count === 1; every later value is
// an ordinary renewal, never re-treated as a new trial conversion.
export const isFirstCharge = (paidCount: number | null | undefined): boolean => paidCount === 1

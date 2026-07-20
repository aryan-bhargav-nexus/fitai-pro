// Vytal Individual — Phase 6 Part 6/13/14/15: the pure state-transition
// logic behind the Razorpay webhook, extracted so it's fully unit-testable
// without a real webhook delivery. app/api/razorpay/webhook/route.ts is a
// thin orchestrator around this function — it never decides state itself.
//
// CONFIDENCE NOTE (Phase 6 report, Section 2): this logic's event-name and
// field assumptions (`subscription.authenticated` firing once a recurring
// mandate is confirmed, ahead of any charge; `paid_count` distinguishing a
// trial's first real charge from a later renewal) reflect Razorpay's
// documented Subscriptions API behavior as best understood at
// implementation time. No Razorpay credentials are configured in this
// environment, so none of this has been exercised against a real or
// TEST-mode Razorpay account. Verify in Razorpay TEST mode before relying
// on this for a real trial conversion.

import type { SubscriptionStatus } from '@/lib/billing/plans'
import { TRIAL_LENGTH_DAYS } from '@/lib/billing/plans'

export interface WebhookProfileState {
  subscription_status: SubscriptionStatus | string | null
  trial_started_at: string | null
  // Go-live Part 10 — preserved so a repeated pending/halted event never
  // resets the grace-window start; only the FIRST entry into past_due stamps it.
  past_due_since?: string | null
}

export interface WebhookPlanInfo {
  key: string
  memberCap: number
}

export interface SubscriptionPatch {
  subscription_status: SubscriptionStatus
  plan_tier?: string
  member_cap?: number
  trial_started_at?: string
  trial_ends_at?: string
  first_charge_due_at?: string
  current_period_start?: string
  current_period_end?: string
  cancelled_at?: string
  // Go-live Part 10 — null clears the grace marker on recovery; an ISO string
  // stamps the moment the subscription first entered past_due.
  past_due_since?: string | null
}

export interface ComputePatchInput {
  eventType: string
  now: Date
  /** Razorpay subscription.entity.paid_count — number of successful charges so far. */
  paidCount: number | null
  /** Razorpay subscription.entity.current_start (unix seconds), if present. */
  subCurrentStart: number | null
  /** Razorpay subscription.entity.current_end (unix seconds), if present. */
  subCurrentEnd: number | null
  /** The plan the person selected at checkout (from subscription.notes.plan_key). */
  plan: WebhookPlanInfo | null
  profile: WebhookProfileState
}

const STANDARD_STATUS_MAP: Record<string, SubscriptionStatus> = {
  'subscription.pending': 'past_due',
  'subscription.halted': 'past_due',
}

// Returns the patch to apply to the profile row, or null if this event
// requires no state change for an Individual subscriber (e.g. an
// `authenticated` echo for someone who isn't newly trialing, or an
// `activated` event with no real charge behind it yet).
export function computeIndividualSubscriptionPatch(input: ComputePatchInput): SubscriptionPatch | null {
  const { eventType, now, paidCount, subCurrentStart, subCurrentEnd, plan, profile } = input
  const hasEverTrialed = profile.trial_started_at != null

  if (eventType === 'subscription.authenticated') {
    // Authorization/mandate confirmed. Only ever activates a NEW trial —
    // for someone who has already trialed before, this is informational
    // only (their access is granted later, by an actual charge event) so a
    // second free trial can never be farmed via repeated authentications.
    //
    // `plan_tier` is set to the SELECTED plan (Starter/Pro/Elite) here, but
    // that is never the in-trial entitlement itself (Phase 6.7 Part 4) — see
    // lib/individual/trialState.getEffectiveEntitlementTier, which
    // substitutes the fixed Starter entitlement for it while trialing.
    if (hasEverTrialed || !plan) return null
    const trialEndsAt = new Date(now.getTime() + TRIAL_LENGTH_DAYS * 86_400_000)
    return {
      subscription_status: 'trialing',
      plan_tier: plan.key,
      member_cap: plan.memberCap,
      trial_started_at: now.toISOString(),
      trial_ends_at: trialEndsAt.toISOString(),
      first_charge_due_at: trialEndsAt.toISOString(),
    }
  }

  if (eventType === 'subscription.activated' || eventType === 'subscription.charged' || eventType === 'subscription.resumed') {
    const charged = (paidCount ?? 0) >= 1
    const periodPatch: Partial<SubscriptionPatch> = {
      ...(subCurrentStart ? { current_period_start: new Date(subCurrentStart * 1000).toISOString() } : {}),
      ...(subCurrentEnd ? { current_period_end: new Date(subCurrentEnd * 1000).toISOString() } : {}),
    }

    if (!charged) {
      // Lifecycle event fired ahead of any real money moving (e.g. a
      // delayed-start trial subscription being marked "activated" in
      // Razorpay's own bookkeeping before its start_at is reached) — never
      // treated as access, paid or trial.
      return null
    }

    return {
      subscription_status: 'active',
      ...(plan ? { plan_tier: plan.key, member_cap: plan.memberCap } : {}),
      ...periodPatch,
      // Go-live Part 10 — a successful charge is the recovery signal: clear
      // any past_due grace marker so entitlement enforcement returns to
      // normal. A renewal (already active) never re-touches trial fields; a
      // trial's first real charge (Part 13's conversion moment) also leaves
      // trial_started_at/trial_ends_at exactly as they were — the permanent
      // historical record of when the trial happened (Part 7).
      past_due_since: null,
    }
  }

  const mapped = STANDARD_STATUS_MAP[eventType]
  if (mapped) {
    // Go-live Part 10 — stamp when the subscription FIRST enters past_due so
    // the 3-day grace window is measured from that moment. A repeated
    // pending/halted event for an already-past_due subscription must not
    // reset the clock, so past_due_since is preserved if already set.
    if (mapped === 'past_due') {
      const startedAt = profile.subscription_status === 'past_due' && profile.past_due_since
        ? profile.past_due_since
        : now.toISOString()
      return { subscription_status: 'past_due', past_due_since: startedAt }
    }
    return { subscription_status: mapped }
  }

  if (eventType === 'subscription.cancelled' || eventType === 'subscription.completed') {
    // Part 8: cancelling during an active trial keeps access through the
    // already-disclosed trial_ends_at — represented as 'trial_cancelled',
    // never blunt 'cancelled', so entitlement checks (getEffectiveEntitlementTier)
    // keep working through that date.
    if (profile.subscription_status === 'trialing') {
      return { subscription_status: 'trial_cancelled', cancelled_at: now.toISOString() }
    }
    return { subscription_status: 'cancelled', cancelled_at: now.toISOString() }
  }

  return null
}

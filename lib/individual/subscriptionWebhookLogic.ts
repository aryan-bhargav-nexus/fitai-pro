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

// ============================================================
// Phase 2 — pay-first Individual billing. A COMPLETELY SEPARATE pure
// function from computeIndividualSubscriptionPatch above, deliberately never
// merged into it: the two model different products (the old unpaid-
// authorization trial vs. the new pay-upfront-immediately flow), and every
// new checkout (app/api/razorpay/create-subscription/route.ts) stamps
// `notes.billing_model: 'pay_first_40day'` on the Razorpay subscription
// specifically so the webhook route (app/api/razorpay/webhook/route.ts) can
// dispatch to the correct one WITHOUT guessing from profile state — an
// in-flight legacy trial subscription's webhooks (no such note) keep
// resolving through the untouched function above, forever.
//
// CONFIDENCE NOTE (Phase 2 report, Part 3/20): Razorpay's documented
// mechanism is that an `addons` entry attached at subscription creation is
// "collected as part of the authorisation transaction" — i.e. charged
// immediately, even when `start_at` defers the recurring cycle. Razorpay's
// public docs describe this narratively but do not publish an exact,
// contractual payload shape for "addon captured during authentication with a
// future start_at" the way they do for the generic Payment entity status
// enum. This function's contract (a captured payment.entity of the expected
// amount, alongside subscription.authenticated) is the most defensible
// reading of the documented behavior, cross-checked against Razorpay's
// general webhook rule ("the payload...contain[s] a payment entity if a
// payment attempt was made before the event was triggered") and the
// standard Payment entity status lifecycle (created -> authorized ->
// captured -> [refunded] / failed). It has NOT been exercised against a
// real or TEST-mode Razorpay account (no credentials are configured in this
// environment) — verify in Razorpay TEST mode before this is relied on for
// a real activation.
export interface PayFirstPaymentInfo {
  /** payload.payment.entity.status, if a payment entity was present on this event. */
  status: string | null
  /** payload.payment.entity.amount (paise), if present. */
  amountPaise: number | null
}

export interface PayFirstProfileState {
  subscription_status: SubscriptionStatus | string | null
  /** Null until the FIRST verified payment ever sets it — immutable afterward (Phase 2 Part 1/4). */
  individual_usage_period_start: string | null
  past_due_since?: string | null
}

export interface ComputePayFirstPatchInput {
  eventType: string
  now: Date
  /** The upfront amount (== the tier's monthly price) this specific checkout was created to collect. */
  expectedUpfrontAmountPaise: number
  payment: PayFirstPaymentInfo | null
  subCurrentStart: number | null
  subCurrentEnd: number | null
  plan: WebhookPlanInfo | null
  profile: PayFirstProfileState
}

export interface PayFirstPatch {
  subscription_status: SubscriptionStatus
  plan_tier?: string
  member_cap?: number
  individual_usage_period_start?: string
  current_period_start?: string
  current_period_end?: string
  cancelled_at?: string
  past_due_since?: string | null
}

export function computeIndividualPayFirstPatch(input: ComputePayFirstPatchInput): PayFirstPatch | null {
  const { eventType, now, expectedUpfrontAmountPaise, payment, subCurrentStart, subCurrentEnd, plan, profile } = input

  if (eventType === 'subscription.authenticated') {
    if (!plan) return null
    // Part 3's hard requirement: authorization/mandate confirmation ALONE
    // (Checkout opened, callback fired, mandate authorized) is never
    // sufficient — only a payment entity that actually CAPTURED the exact
    // expected upfront amount activates the account. Anything else (no
    // payment entity, wrong status, wrong amount) is a no-op: the profile
    // stays 'pending_authorization' and a later, correct event (or manual
    // review) is what moves it forward — never a silent partial activation.
    if (!payment || payment.status !== 'captured' || payment.amountPaise !== expectedUpfrontAmountPaise) {
      return null
    }
    return {
      subscription_status: 'active',
      plan_tier: plan.key,
      member_cap: plan.memberCap,
      // Immutability (Part 4): the caller (webhook route) must only persist
      // this field when profile.individual_usage_period_start is currently
      // null — included here unconditionally because THIS function only
      // ever runs for a fresh pay-first activation, never a renewal.
      individual_usage_period_start: now.toISOString(),
      ...(subCurrentStart ? { current_period_start: new Date(subCurrentStart * 1000).toISOString() } : {}),
      ...(subCurrentEnd ? { current_period_end: new Date(subCurrentEnd * 1000).toISOString() } : {}),
    }
  }

  if (eventType === 'subscription.activated' || eventType === 'subscription.charged' || eventType === 'subscription.resumed') {
    // Part 4 — the Day-40 first recurring charge, and every renewal after
    // it: billing-state only. NEVER touches individual_usage_period_start
    // (that anchor is immutable once set at first-payment activation above)
    // and never re-derives plan_tier from anything other than the note the
    // ORIGINAL checkout stamped, so a mid-cycle plan-map edit can't quietly
    // reclassify an existing subscriber.
    return {
      subscription_status: 'active',
      ...(plan ? { plan_tier: plan.key, member_cap: plan.memberCap } : {}),
      ...(subCurrentStart ? { current_period_start: new Date(subCurrentStart * 1000).toISOString() } : {}),
      ...(subCurrentEnd ? { current_period_end: new Date(subCurrentEnd * 1000).toISOString() } : {}),
      past_due_since: null,
    }
  }

  const mapped = STANDARD_STATUS_MAP[eventType]
  if (mapped === 'past_due') {
    const startedAt = profile.subscription_status === 'past_due' && profile.past_due_since
      ? profile.past_due_since
      : now.toISOString()
    return { subscription_status: 'past_due', past_due_since: startedAt }
  }

  if (eventType === 'subscription.cancelled' || eventType === 'subscription.completed') {
    // No trial in this flow, so there is no 'trial_cancelled' branch —
    // cancelling a pay-first subscription (before OR after activation)
    // always maps to the same terminal 'cancelled' state.
    return { subscription_status: 'cancelled', cancelled_at: now.toISOString() }
  }

  return null
}

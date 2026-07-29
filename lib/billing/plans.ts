// Vytal billing plans — single source of truth for tiers, prices and member caps.
// Prices are monthly, in paise (Razorpay works in the smallest currency unit).
// razorpayPlanId is filled from env vars once the Plans are created in Razorpay.

export type PlanAudience = 'individual' | 'trainer' | 'academy' | 'gym'

// Master switch for self-serve Razorpay checkout.
export const PAYMENTS_ENABLED = true

// Which audiences can pay online right now. Others stay on the waitlist.
export const PAID_AUDIENCES: PlanAudience[] = ['individual', 'trainer']

export const paymentsEnabledFor = (audience: PlanAudience): boolean =>
  PAYMENTS_ENABLED && PAID_AUDIENCES.includes(audience)

// Audiences that "Book a Demo" (WhatsApp) instead of joining a waitlist.
export const DEMO_AUDIENCES: PlanAudience[] = ['gym']
export const isDemoAudience = (audience: PlanAudience): boolean =>
  DEMO_AUDIENCES.includes(audience)

// WhatsApp deep-link for the "Book a Demo" CTA (number set via env).
export const whatsappDemoHref = (): string => {
  const num = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '918618285913'
  const msg = encodeURIComponent("Hi Vytal, I'd like to book a demo for my gym.")
  return `https://wa.me/${num}?text=${msg}`
}

export interface BillingPlan {
  key: string            // internal id, e.g. 'gym_100'
  audience: PlanAudience
  label: string          // shown to users, e.g. 'Up to 100 members'
  priceInr: number       // rupees per month (display)
  amountPaise: number    // rupees * 100 (Razorpay charge amount)
  memberCap: number      // max people allowed on this plan
  razorpayPlanIdEnv: string // env var holding the Razorpay plan_id
  highlight?: boolean    // "most popular" tier for its audience
  /**
   * Phase 6 Part 3: BCA analyses and plan regenerations are SEPARATE,
   * independently-metered entitlements — never a shared/combined credit
   * pool. Only ever set for `audience: 'individual'` today. The initial
   * plan a person receives (onboarding, or their first plan after a fresh
   * BCA) is never counted against either — these caps govern only
   * additional, user-triggered consumption within a billing cycle.
   */
  bcaPerMonth?: number
  regenerationsPerMonth?: number
  /**
   * Phase 5 Part 7/10: true when priceInr is a reasoned extrapolation, not a
   * cost-audited number. No repo/docs data exists on real per-client Gemini +
   * infra spend, so this cannot yet be validated against a margin target.
   * Checkout UIs must gate on this — never let a person pay for a plan whose
   * price hasn't been cost-confirmed (see Phase 5 report, Section 10/11;
   * Phase 6 report, Section 21/22).
   */
  provisionalPricing?: boolean
}

const plan = (
  key: string,
  audience: PlanAudience,
  label: string,
  priceInr: number,
  memberCap: number,
  opts: { highlight?: boolean; bcaPerMonth?: number; regenerationsPerMonth?: number; provisionalPricing?: boolean } = {},
): BillingPlan => ({
  key,
  audience,
  label,
  priceInr,
  amountPaise: priceInr * 100,
  memberCap,
  razorpayPlanIdEnv: `RAZORPAY_PLAN_${key.toUpperCase()}`,
  highlight: opts.highlight ?? false,
  bcaPerMonth: opts.bcaPerMonth,
  regenerationsPerMonth: opts.regenerationsPerMonth,
  provisionalPricing: opts.provisionalPricing ?? false,
})

export const BILLING_PLANS: BillingPlan[] = [
  // Individual (self-serve, online) — three tiers: depth + cadence, per
  // Phase 6's authoritative pricing/entitlement reconciliation. BCA analyses
  // and plan regenerations are tracked and enforced completely independently
  // (Phase 6 Part 3) — see lib/individual/entitlements.ts.
  plan('individual_solo', 'individual', 'Starter', 399, 1, { bcaPerMonth: 2, regenerationsPerMonth: 0 }),
  plan('individual_pro', 'individual', 'Pro', 699, 1, { highlight: true, bcaPerMonth: 2, regenerationsPerMonth: 3 }),
  plan('individual_elite', 'individual', 'Elite', 999, 1, { bcaPerMonth: 4, regenerationsPerMonth: 6 }),

  // Personal Trainer (self-serve, online) — three launch tiers, 10/15/20
  // active clients. All three are founder-approved LAUNCH plans as of Phase
  // 6.5 — Trainer Elite's price (₹3,299) was provisional through Phase 5/6
  // pending a cost/margin audit; that audit is now complete (Phase 6.5
  // report Section 12) and the founder has approved ₹3,299 as the launch
  // price, so `provisionalPricing` is no longer set on any Trainer tier.
  // NOTE: Elite still requires a real `billing_plan_map` row (a live
  // Razorpay Plan id) before checkout will succeed — see Phase 6.5 report
  // Section 15/23. That is a genuine infrastructure dependency, checked
  // separately in /api/razorpay/create-subscription, and is intentionally
  // NOT bypassed by removing provisionalPricing here.
  plan('trainer_10', 'trainer', 'Trainer Starter — up to 10 clients', 1799, 10),
  plan('trainer_15', 'trainer', 'Trainer Pro — up to 15 clients', 2599, 15, { highlight: true }),
  plan('trainer_20', 'trainer', 'Trainer Elite — up to 20 clients', 3299, 20),

  // Sports academy
  plan('academy_15', 'academy', 'Up to 15 students', 1999, 15),
  plan('academy_30', 'academy', 'Up to 30 students', 3999, 30, { highlight: true }),
  plan('academy_70', 'academy', 'Up to 70 students', 5999, 70),
  plan('academy_100', 'academy', 'Up to 100 students', 8999, 100),

  // Gym
  plan('gym_50', 'gym', 'Up to 50 members', 4999, 50),
  plan('gym_100', 'gym', 'Up to 100 members', 8999, 100, { highlight: true }),
  plan('gym_150', 'gym', 'Up to 150 members', 11999, 150),
]

export const getPlan = (key?: string | null): BillingPlan | undefined =>
  BILLING_PLANS.find(p => p.key === key)

// Phase 6.5 — cross-audience checkout isolation. An Individual plan may only
// ever be bought by an Individual-audience profile; a Trainer/Gym/Academy
// plan may only ever be bought by an org owner (audience/gym_id checked
// separately in the route — this only covers the Individual-plan side,
// which previously had no audience check at all).
export const canPurchaseAudiencePlan = (planAudience: PlanAudience, profileAudience: string | null | undefined): boolean =>
  planAudience !== 'individual' || profileAudience === 'individual'

// Phase 5 Part 7/10: a plan whose price hasn't been cost-confirmed must
// never be purchasable, on top of the existing audience-level payments gate.
export const isPlanPurchasable = (plan: BillingPlan): boolean =>
  paymentsEnabledFor(plan.audience) && !plan.provisionalPricing

export const plansForAudience = (audience: PlanAudience): BillingPlan[] =>
  BILLING_PLANS.filter(p => p.audience === audience)

// The Razorpay plan_id for a tier, read from env at runtime.
export const razorpayPlanId = (key: string): string | undefined =>
  process.env[`RAZORPAY_PLAN_${key.toUpperCase()}`]

// Subscription lifecycle states we store on gyms/profiles.
//
// Phase 6 Part 5: extended with the two trial-specific states, reusing this
// existing column/type rather than introducing a second, contradictory state
// model. 'pending_authorization' and 'trialing' are Individual-only today —
// Gym/Academy/Trainer never enter either (they don't offer a trial in V1,
// Phase 6 Part 18). 'trial_cancelled' is distinct from 'cancelled' only in
// that it may still be enforcing trial-period access through trial_ends_at
// (Phase 6 Part 8's "access continues until trial_ends_at" policy) — see
// lib/individual/trialState.ts.
export type SubscriptionStatus =
  | 'inactive'              // never subscribed
  | 'pending_authorization' // Razorpay subscription created, checkout opened — mandate not yet confirmed server-side
  | 'trialing'               // authorization confirmed (webhook), 7-day Starter trial active
  | 'trial_cancelled'        // person cancelled during the trial — access continues only through trial_ends_at, never charged
  | 'active'                 // paid and current (trial converted, or a plan change while active)
  | 'past_due'               // a renewal charge failed, in grace window
  | 'cancelled'              // ended — no further billing, no further access beyond the paid period already covered
  | 'expired'                // paid period ended without renewal (failed retries exhausted) — see Section 10's Free Experience

// Phase 6 Part 4, reconciled to 7 days by Phase 6.7: the trial length is a
// fixed, disclosed window — the same number everywhere it's computed or
// displayed, never re-derived ad hoc.
export const TRIAL_LENGTH_DAYS = 7

// Phase 6.7 Part 4 — the founder's final trial policy: every trial's
// ENTITLEMENT is always Starter, regardless of which plan (Starter/Pro/Elite)
// the person selected for post-trial billing. `profiles.plan_tier` continues
// to store the SELECTED plan throughout trialing (see
// lib/individual/subscriptionWebhookLogic.ts) — this constant is what
// lib/individual/trialState.getEffectiveEntitlementTier substitutes for it
// while a trial is in progress, so the two concepts can never be conflated.
export const TRIAL_ENTITLEMENT_PLAN_KEY = 'individual_solo'

// Production go-live Part 10 — V1 payment-failure policy. When a recurring
// charge fails (subscription enters past_due), the person keeps full access
// for this many days (with a payment-issue banner) before premium
// entitlements PAUSE. No data is ever deleted; a later successful charge
// restores entitlement. The single source of truth for the grace length,
// used by both entitlement enforcement and any UI copy.
export const PAST_DUE_GRACE_DAYS = 3

// ============================================================
// Launch Phase 2 — pay-first individual billing (supersedes the 7-day
// unpaid-authorization trial above for NEW checkouts; TRIAL_LENGTH_DAYS and
// everything above it are kept, unmodified, purely for historical/legacy
// accounts already in a trial state — see lib/individual/trialState.ts and
// the "LEGACY TRIAL USERS" section of the Phase 2 report).
// ============================================================

// The founder's final Phase 2 pricing/access decision: a new Individual
// subscriber pays the full tier price immediately (Day 0) and access
// activates only once that payment is server-verified. In exchange, the
// first recurring Razorpay charge is deferred by this many extra "bonus
// access" days on top of one normal 30-day cycle — never a second free
// month, never a stretched usage allowance (see INDIVIDUAL_USAGE_WINDOW_DAYS
// below, which is completely independent of this number).
export const INDIVIDUAL_BONUS_ACCESS_DAYS = 10

// Day-0 payment + Day-30 normal cycle + Day-10 bonus = the first recurring
// Razorpay charge at Day 40. This is the ONLY place this number is computed
// — every caller (checkout, webhook, UI copy) derives it from here, never a
// second hardcoded "40".
export const INDIVIDUAL_FIRST_RENEWAL_DAYS = 30 + INDIVIDUAL_BONUS_ACCESS_DAYS

// Independent of Razorpay's billing cadence entirely (Phase 2 Part 1's core
// requirement: "BILLING WINDOW and USAGE ALLOWANCE WINDOW are DIFFERENT
// concepts"). BCA/regeneration allowances reset every 30 days from a
// person's OWN individual_usage_period_start anchor — see
// lib/individual/entitlements.ts's computeUsageWindowStart — regardless of
// when (or whether) Razorpay actually charges them. Never touch this
// thinking it needs to match INDIVIDUAL_FIRST_RENEWAL_DAYS; they are
// deliberately different numbers measuring deliberately different things.
export const INDIVIDUAL_USAGE_WINDOW_DAYS = 30

// The moment this phase's pay-first checkout flow ships. Used ONLY to decide
// whether a given Individual profile is subject to the new "no access before
// verified payment" direct-route guard (middleware.ts) — an account created
// before this instant keeps behaving exactly as it did before this phase,
// whatever state it's already in (legacy trial, legacy free-preview,
// complimentary). Never used for billing math. Update this constant only if
// the actual deploy date differs from when this was written — it must never
// retroactively reclassify an existing account.
export const PAY_FIRST_LAUNCH_AT = '2026-07-29T00:00:00.000Z'

// Non-terminal Individual subscription states — a person in any of these
// already has (or is establishing) a Razorpay subscription, so a fresh
// checkout must never create a SECOND one (production go-live Part 11).
export const ACTIVE_INDIVIDUAL_SUB_STATUSES: SubscriptionStatus[] = [
  'pending_authorization', 'trialing', 'trial_cancelled', 'active', 'past_due',
]

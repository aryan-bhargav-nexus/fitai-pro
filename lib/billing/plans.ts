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

  // Personal Trainer (self-serve, online) — Phase 5 Part 7/9: re-scoped from
  // the old 5/10/15-client structure to 10/15/20, matching real client-roster
  // sizes trainers reported. Starter (10) and Pro (15) keep the exact prices
  // the old trainer_10/trainer_15 tiers already charged — those were live
  // numbers, not re-derived. Elite (20) is new: extrapolated from the same
  // per-client marginal-discount curve the other two already follow, and is
  // NOT cost-audited (see provisionalPricing + Phase 6 report Section 21/22).
  plan('trainer_10', 'trainer', 'Trainer Starter — up to 10 clients', 1799, 10),
  plan('trainer_15', 'trainer', 'Trainer Pro — up to 15 clients', 2599, 15, { highlight: true }),
  plan('trainer_20', 'trainer', 'Trainer Elite — up to 20 clients', 3299, 20, { provisionalPricing: true }),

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
  | 'trialing'               // authorization confirmed (webhook), 15-day trial active
  | 'trial_cancelled'        // person cancelled during the trial — access continues only through trial_ends_at, never charged
  | 'active'                 // paid and current (trial converted, or a plan change while active)
  | 'past_due'               // a renewal charge failed, in grace window
  | 'cancelled'              // ended — no further billing, no further access beyond the paid period already covered
  | 'expired'                // paid period ended without renewal (failed retries exhausted) — see Section 10's Free Experience

// Phase 6 Part 4: the trial length is a fixed, disclosed window — the same
// number everywhere it's computed or displayed, never re-derived ad hoc.
export const TRIAL_LENGTH_DAYS = 15

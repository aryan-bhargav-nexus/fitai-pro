// Vytal billing plans — single source of truth for tiers, prices and member caps.
// Prices are monthly, in paise (Razorpay works in the smallest currency unit).
// razorpayPlanId is filled from env vars once the Plans are created in Razorpay.

export type PlanAudience = 'individual' | 'trainer' | 'academy' | 'gym'

// Master switch. When false, all self-serve Razorpay checkout is turned off and
// the public site runs on a waitlist instead. Flip to true to re-enable payments.
export const PAYMENTS_ENABLED = false

export interface BillingPlan {
  key: string            // internal id, e.g. 'gym_100'
  audience: PlanAudience
  label: string          // shown to users, e.g. 'Up to 100 members'
  priceInr: number       // rupees per month (display)
  amountPaise: number    // rupees * 100 (Razorpay charge amount)
  memberCap: number      // max people allowed on this plan
  razorpayPlanIdEnv: string // env var holding the Razorpay plan_id
  highlight?: boolean    // "most popular" tier for its audience
}

const plan = (
  key: string,
  audience: PlanAudience,
  label: string,
  priceInr: number,
  memberCap: number,
  highlight = false,
): BillingPlan => ({
  key,
  audience,
  label,
  priceInr,
  amountPaise: priceInr * 100,
  memberCap,
  razorpayPlanIdEnv: `RAZORPAY_PLAN_${key.toUpperCase()}`,
  highlight,
})

export const BILLING_PLANS: BillingPlan[] = [
  // Individual (self-serve, online)
  plan('individual_solo', 'individual', 'Individual', 249, 1, true),

  // Private trainer
  plan('trainer_5', 'trainer', 'Up to 5 clients', 1299, 5),
  plan('trainer_10', 'trainer', 'Up to 10 clients', 1799, 10, true),
  plan('trainer_15', 'trainer', 'Up to 15 clients', 2599, 15),

  // Sports academy
  plan('academy_15', 'academy', 'Up to 15 students', 1999, 15),
  plan('academy_30', 'academy', 'Up to 30 students', 3999, 30, true),
  plan('academy_70', 'academy', 'Up to 70 students', 5999, 70),
  plan('academy_100', 'academy', 'Up to 100 students', 8999, 100),

  // Gym
  plan('gym_50', 'gym', 'Up to 50 members', 4999, 50),
  plan('gym_100', 'gym', 'Up to 100 members', 8999, 100, true),
  plan('gym_150', 'gym', 'Up to 150 members', 11999, 150),
]

export const getPlan = (key?: string | null): BillingPlan | undefined =>
  BILLING_PLANS.find(p => p.key === key)

export const plansForAudience = (audience: PlanAudience): BillingPlan[] =>
  BILLING_PLANS.filter(p => p.audience === audience)

// The Razorpay plan_id for a tier, read from env at runtime.
export const razorpayPlanId = (key: string): string | undefined =>
  process.env[`RAZORPAY_PLAN_${key.toUpperCase()}`]

// Subscription lifecycle states we store on gyms/profiles.
export type SubscriptionStatus =
  | 'inactive'   // never subscribed
  | 'active'     // paid and current
  | 'past_due'   // a charge failed, in grace window
  | 'cancelled'  // ended

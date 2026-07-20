import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { getPlan, paymentsEnabledFor, isPlanPurchasable, TRIAL_LENGTH_DAYS } from '@/lib/billing/plans'
import { createSubscription, isConfigured } from '@/lib/razorpay'
import { logError } from '@/lib/error-logger'
import { checkRateLimit } from '@/lib/rate-limit'
import { hasEverTrialed } from '@/lib/individual/trialState'

export const maxDuration = 30

// Creates a Razorpay subscription for the logged-in user and returns the
// subscription id + public key so the client can open Razorpay Checkout.
// Individuals pay on their profile; owners pay on their organisation (gym).
export async function POST(req: NextRequest) {
  try {
    if (!isConfigured()) {
      return NextResponse.json({ error: 'Payments are not configured yet.' }, { status: 400 })
    }

    const userSupabase = createClient()
    const { data: { user } } = await userSupabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    // Throttle checkout starts: 15/user/hour.
    if (!(await checkRateLimit(`create-subscription:${user.id}`, 15, 60 * 60 * 1000))) {
      return NextResponse.json({ error: 'Too many attempts. Please try again later.' }, { status: 429 })
    }

    const body = await req.json().catch(() => ({}))
    const planKey: string = body.planKey || 'individual_solo'
    const plan = getPlan(planKey)
    if (!plan) return NextResponse.json({ error: 'Unknown plan' }, { status: 400 })

    if (!paymentsEnabledFor(plan.audience)) {
      return NextResponse.json({ error: 'This plan is not available for online purchase yet — please join the waitlist.' }, { status: 403 })
    }

    // Phase 5 Part 7/10: this tier's price is a reasoned estimate, not a
    // cost-audited number — never let a real charge go through on it.
    if (!isPlanPurchasable(plan)) {
      return NextResponse.json({ error: 'This plan’s pricing is still being finalised — please check back soon.' }, { status: 403 })
    }

    const supabase = createServiceClient()

    const { data: mapRow } = await supabase
      .from('billing_plan_map')
      .select('razorpay_plan_id')
      .eq('plan_key', planKey)
      .maybeSingle()
    if (!mapRow?.razorpay_plan_id) {
      return NextResponse.json({ error: 'Plan not set up in Razorpay yet.' }, { status: 400 })
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('id, gym_id, role, trial_started_at')
      .eq('user_id', user.id)
      .single()
    if (!profile) return NextResponse.json({ error: 'Profile not found' }, { status: 404 })

    const isIndividual = plan.audience === 'individual'
    if (!isIndividual && (profile.role !== 'gym_owner' || !profile.gym_id)) {
      return NextResponse.json({ error: 'Only an organisation owner can buy this plan.' }, { status: 403 })
    }

    // Phase 6 Part 4/7: a person who has never trialed gets the 15-day trial
    // — authorization now, first real charge deferred via `startAt`. Someone
    // who has already trialed once (ever, per hasEverTrialed) is charged
    // immediately instead of getting a second trial (Part 7's "prevent
    // repeatedly creating trials to farm entitlements"); this still lets a
    // genuinely lapsed subscriber resubscribe normally (Phase 0.6 Section 5's
    // Reactivation), just without a second free window.
    // Trainer/Academy/Gym subscriptions are entirely unaffected — this
    // branch only ever runs for `audience: 'individual'` (Phase 6 Part 18).
    const grantsTrial = isIndividual && !hasEverTrialed(profile)
    const startAt = grantsTrial ? Math.floor(Date.now() / 1000) + TRIAL_LENGTH_DAYS * 86_400 : undefined

    const subscription = await createSubscription(mapRow.razorpay_plan_id, {
      startAt,
      notes: {
        user_id: user.id,
        profile_id: profile.id,
        gym_id: profile.gym_id || '',
        plan_key: planKey,
      },
    })

    // Server state stays authoritative throughout (Phase 6 Part 5): nothing
    // here marks the person trialing, active, or entitled to anything yet —
    // that only ever happens once the webhook confirms Razorpay's own state
    // (subscription.authenticated / .activated / .charged). This call only
    // records that a checkout was *started*, so the Subscription UI can show
    // "awaiting authorization" and so the webhook has a subscription id to
    // match against.
    if (isIndividual) {
      await supabase.from('profiles').update({
        pending_plan_key: planKey,
        razorpay_subscription_id: subscription.id,
        subscription_status: 'pending_authorization',
      }).eq('id', profile.id)
    } else {
      await supabase.from('gyms').update({
        plan_tier: planKey,
        member_cap: plan.memberCap,
        razorpay_subscription_id: subscription.id,
        subscription_status: 'inactive',
      }).eq('id', profile.gym_id)
    }

    return NextResponse.json({
      subscriptionId: subscription.id,
      keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
      amount: plan.amountPaise,
      planLabel: plan.label,
      priceInr: plan.priceInr,
      trial: grantsTrial,
      trialDays: grantsTrial ? TRIAL_LENGTH_DAYS : undefined,
    })
  } catch (err) {
    await logError('razorpay:create-subscription', err, { severity: 'error' })
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Could not start checkout' }, { status: 500 })
  }
}

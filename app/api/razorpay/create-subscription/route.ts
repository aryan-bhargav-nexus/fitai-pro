import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { getPlan } from '@/lib/billing/plans'
import { createSubscription, isConfigured } from '@/lib/razorpay'
import { logError } from '@/lib/error-logger'

export const maxDuration = 30

// Creates a Razorpay subscription for the logged-in user and returns the
// subscription id + public key so the client can open Razorpay Checkout.
// Individuals self-serve on the 'individual_solo' plan.
export async function POST(req: NextRequest) {
  try {
    if (!isConfigured()) {
      return NextResponse.json({ error: 'Payments are not configured yet.' }, { status: 400 })
    }

    const userSupabase = createClient()
    const { data: { user } } = await userSupabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const body = await req.json().catch(() => ({}))
    const planKey: string = body.planKey || 'individual_solo'
    const plan = getPlan(planKey)
    if (!plan) return NextResponse.json({ error: 'Unknown plan' }, { status: 400 })

    // Only individuals may self-serve; org plans are activated by admin.
    if (plan.audience !== 'individual') {
      return NextResponse.json({ error: 'This plan is activated by the Vytal team after a demo.' }, { status: 403 })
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
      .select('id')
      .eq('user_id', user.id)
      .single()
    if (!profile) return NextResponse.json({ error: 'Profile not found' }, { status: 404 })

    const subscription = await createSubscription(mapRow.razorpay_plan_id, {
      notes: { user_id: user.id, profile_id: profile.id, plan_key: planKey },
    })

    // Record the pending subscription; status flips to 'active' via the webhook.
    await supabase.from('profiles').update({
      plan_tier: planKey,
      member_cap: plan.memberCap,
      razorpay_subscription_id: subscription.id,
      subscription_status: 'inactive',
    }).eq('id', profile.id)

    return NextResponse.json({
      subscriptionId: subscription.id,
      keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
      amount: plan.amountPaise,
      planLabel: plan.label,
    })
  } catch (err) {
    await logError('razorpay:create-subscription', err, { severity: 'error' })
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Could not start checkout' }, { status: 500 })
  }
}

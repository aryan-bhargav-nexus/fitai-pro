import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getPlan } from '@/lib/billing/plans'
import { hasFullIndividualEntitlement } from '@/lib/individual/trialState'

// Phase 2 Part 12 — server-authoritative status the /upgrade "Confirming
// your payment…" pending UX polls. Deliberately read-only and cheap (one
// row, no Razorpay call) — the webhook is what actually advances state; this
// only ever reports what's already been persisted. Never invents a "next
// billing date" client-side (Part 11) — current_period_end here is the same
// value the webhook wrote from Razorpay's own current_end.
export async function GET() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: profile } = await supabase
    .from('profiles')
    .select('subscription_status, plan_tier, current_period_end, razorpay_subscription_id, access_type, complimentary_expires_at, trial_ends_at, past_due_since')
    .eq('user_id', user.id)
    .eq('audience', 'individual')
    .maybeSingle()

  if (!profile) return NextResponse.json({ error: 'No Individual account found' }, { status: 404 })

  const active = hasFullIndividualEntitlement(profile)
  const plan = profile.plan_tier ? getPlan(profile.plan_tier) : undefined

  return NextResponse.json({
    status: profile.subscription_status,
    active,
    planKey: profile.plan_tier,
    planLabel: plan?.label ?? null,
    priceInr: plan?.priceInr ?? null,
    nextBillingDate: profile.current_period_end,
    hasSubscription: Boolean(profile.razorpay_subscription_id),
  })
}

import { NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { cancelSubscription, isConfigured } from '@/lib/razorpay'
import { logError } from '@/lib/error-logger'

// Phase 6 Part 8/9 — trial and subscription cancellation. No dark patterns
// (Phase 0.6 Section 9): one action, immediately respected, no retention
// maze, no guilt copy. Cancelling during the trial keeps access through the
// already-disclosed trial_ends_at (subscription_status -> 'trial_cancelled');
// cancelling an active paid subscription keeps access through the paid
// period already covered (subscription_status -> 'cancelled', access logic
// elsewhere already treats current_period_end as the access boundary).
//
// Server-authoritative: cancels with Razorpay first (so no future charge can
// occur), then reflects that locally — never the reverse order, and the
// local state is never set optimistically before Razorpay confirms.
export async function POST() {
  try {
    const userSupabase = createClient()
    const { data: { user } } = await userSupabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const supabase = createServiceClient()
    const { data: profile } = await supabase
      .from('profiles')
      .select('id, audience, subscription_status, razorpay_subscription_id')
      .eq('user_id', user.id)
      .eq('audience', 'individual')
      .single()
    if (!profile || profile.audience !== 'individual') {
      return NextResponse.json({ error: 'Not available' }, { status: 403 })
    }

    if (profile.subscription_status !== 'trialing' && profile.subscription_status !== 'active' && profile.subscription_status !== 'past_due') {
      return NextResponse.json({ error: 'No active subscription to cancel.' }, { status: 400 })
    }

    if (!profile.razorpay_subscription_id) {
      return NextResponse.json({ error: 'No subscription on file.' }, { status: 400 })
    }

    if (isConfigured()) {
      try {
        await cancelSubscription(profile.razorpay_subscription_id, true)
      } catch (err) {
        await logError('individual-subscription-cancel:razorpay', err, { severity: 'error', memberId: profile.id })
        return NextResponse.json({ error: 'Could not reach the payment provider to cancel. Please try again.' }, { status: 502 })
      }
    }

    const wasTrialing = profile.subscription_status === 'trialing'
    const { error } = await supabase.from('profiles').update({
      subscription_status: wasTrialing ? 'trial_cancelled' : 'cancelled',
      cancelled_at: new Date().toISOString(),
    }).eq('id', profile.id)

    if (error) return NextResponse.json({ error: 'Could not save cancellation. Please try again.' }, { status: 500 })

    return NextResponse.json({ success: true, status: wasTrialing ? 'trial_cancelled' : 'cancelled' })
  } catch (err) {
    await logError('individual-subscription-cancel', err, { severity: 'error' })
    return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 })
  }
}

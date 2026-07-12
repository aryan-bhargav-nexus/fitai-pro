import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { verifyWebhookSignature, minimizeWebhookPayload } from '@/lib/razorpay'
import { logError } from '@/lib/error-logger'
import type { SubscriptionStatus } from '@/lib/billing/plans'

export const maxDuration = 30

// Razorpay subscription events → account status. Signature-verified so only
// genuine Razorpay calls can change billing state.
const STATUS_MAP: Record<string, SubscriptionStatus> = {
  'subscription.activated': 'active',
  'subscription.charged': 'active',
  'subscription.resumed': 'active',
  'subscription.authenticated': 'inactive',
  'subscription.pending': 'past_due',
  'subscription.halted': 'past_due',
  'subscription.cancelled': 'cancelled',
  'subscription.completed': 'cancelled',
}

export async function POST(req: NextRequest) {
  // NOTE: intentionally NOT IP rate-limited. Razorpay must always be able to
  // deliver billing events, and the HMAC signature check below already rejects
  // any request that isn't a genuine Razorpay call — that is the throttle here.
  try {
    const rawBody = await req.text()
    const signature = req.headers.get('x-razorpay-signature')

    if (!verifyWebhookSignature(rawBody, signature)) {
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
    }

    const event = JSON.parse(rawBody)
    const eventType: string = event?.event || 'unknown'
    const sub = event?.payload?.subscription?.entity
    const subscriptionId: string | undefined = sub?.id

    const supabase = createServiceClient()

    // Resolve the owning profile/gym BEFORE logging, so the audit row can be
    // scoped to them (Phase 2.5A found billing_events had no member/gym link
    // at all, so a member's historical rows outlived their account deletion
    // with no way to find them). Read-only lookups — the actual status
    // update below is unaffected by this.
    let matchedMemberId: string | null = null
    let matchedGymId: string | null = null
    if (subscriptionId) {
      const { data: matchedProfile } = await supabase
        .from('profiles').select('id').eq('razorpay_subscription_id', subscriptionId).maybeSingle()
      if (matchedProfile) {
        matchedMemberId = matchedProfile.id
      } else {
        const { data: matchedGym } = await supabase
          .from('gyms').select('id').eq('razorpay_subscription_id', subscriptionId).maybeSingle()
        if (matchedGym) matchedGymId = matchedGym.id
      }
    }

    // Audit every verified event — with obvious PII-bearing fields (email,
    // contact/phone) stripped from the stored payload first. Nothing that
    // drives STATUS_MAP or the status update below reads these fields, so
    // removing them doesn't affect billing operations or webhook idempotency.
    await supabase.from('billing_events').insert({
      event_type: eventType,
      razorpay_id: subscriptionId || event?.payload?.payment?.entity?.id || null,
      payload: minimizeWebhookPayload(event),
      member_id: matchedMemberId,
      gym_id: matchedGymId,
    })

    const newStatus = STATUS_MAP[eventType]
    if (newStatus && subscriptionId) {
      const periodEnd = sub?.current_end ? new Date(sub.current_end * 1000).toISOString() : null
      const patch: Record<string, unknown> = { subscription_status: newStatus }
      if (periodEnd) patch.current_period_end = periodEnd

      // The subscription id lives on either a profile (individual) or a gym (org).
      const { data: prof } = await supabase
        .from('profiles').update(patch).eq('razorpay_subscription_id', subscriptionId).select('id')
      if (!prof || prof.length === 0) {
        await supabase.from('gyms').update(patch).eq('razorpay_subscription_id', subscriptionId)
      }
    }

    return NextResponse.json({ received: true })
  } catch (err) {
    await logError('razorpay:webhook', err, { severity: 'critical' })
    // The signature was already verified above, so a failure here is a genuine
    // processing error (e.g. transient DB outage). Return 500 so Razorpay retries
    // and we don't silently drop a billing state change.
    return NextResponse.json({ error: 'Processing failed' }, { status: 500 })
  }
}

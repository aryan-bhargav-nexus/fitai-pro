import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { verifyWebhookSignature, minimizeWebhookPayload, hashWebhookBody } from '@/lib/razorpay'
import { logError } from '@/lib/error-logger'
import { getPlan, type SubscriptionStatus } from '@/lib/billing/plans'
import { computeIndividualSubscriptionPatch, computeIndividualPayFirstPatch } from '@/lib/individual/subscriptionWebhookLogic'
import { captureServerEvent, flushAnalytics } from '@/lib/services/analytics'
import { POSTHOG_EVENTS } from '@/lib/events/posthogRegistry'

// Subscription lifecycle events this webhook cares about for product
// analytics — a small subset of ORG_STATUS_MAP's event vocabulary, since not
// every Razorpay event type maps to a Started/Renewed/Cancelled moment.
const SUBSCRIPTION_LIFECYCLE_MAP: Record<string, typeof POSTHOG_EVENTS[keyof typeof POSTHOG_EVENTS]> = {
  'subscription.activated': POSTHOG_EVENTS.SubscriptionStarted,
  'subscription.charged': POSTHOG_EVENTS.SubscriptionRenewed,
  'subscription.cancelled': POSTHOG_EVENTS.SubscriptionCancelled,
  'subscription.completed': POSTHOG_EVENTS.SubscriptionCancelled,
}

export const maxDuration = 30

// Razorpay subscription events → account status. Used for the ORG path
// (gym/academy/trainer) exactly as before Phase 6 — that behavior is
// intentionally unchanged (Phase 6 Part 18/24). The Individual path below
// uses computeIndividualSubscriptionPatch instead, which is trial-aware.
const ORG_STATUS_MAP: Record<string, SubscriptionStatus> = {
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
    const eventCreatedAt: number | null = typeof event?.created_at === 'number' ? event.created_at : null

    const supabase = createServiceClient()

    // Phase 6 Part 15 — idempotency. A retried delivery of the identical
    // event hashes identically; the unique index on billing_events.event_hash
    // makes a duplicate insert fail, which we treat as "already processed"
    // rather than an error. (Falls back to always-processing if the
    // migration adding event_hash hasn't been applied yet — see
    // supabase/individual-trial-billing.sql — never a hard failure.)
    const eventHash = hashWebhookBody(rawBody)

    let matchedMemberId: string | null = null
    let matchedGymId: string | null = null
    let matchedProfile: { id: string; subscription_status: string | null; trial_started_at: string | null; last_webhook_event_at: string | null; past_due_since: string | null; individual_usage_period_start: string | null } | null = null
    if (subscriptionId) {
      const { data: p } = await supabase
        .from('profiles')
        .select('id, subscription_status, trial_started_at, last_webhook_event_at, past_due_since, individual_usage_period_start')
        .eq('razorpay_subscription_id', subscriptionId)
        .maybeSingle()
      if (p) {
        matchedMemberId = p.id
        matchedProfile = p
      } else {
        const { data: g } = await supabase.from('gyms').select('id, last_webhook_event_at').eq('razorpay_subscription_id', subscriptionId).maybeSingle()
        if (g) matchedGymId = g.id
      }
    }

    const { error: insertError } = await supabase.from('billing_events').insert({
      event_type: eventType,
      razorpay_id: subscriptionId || event?.payload?.payment?.entity?.id || null,
      payload: minimizeWebhookPayload(event),
      member_id: matchedMemberId,
      gym_id: matchedGymId,
      event_hash: eventHash,
      razorpay_event_created_at: eventCreatedAt ? new Date(eventCreatedAt * 1000).toISOString() : null,
    })
    if (insertError && insertError.code === '23505') {
      // Duplicate delivery of an event already processed — acknowledge
      // without reapplying the status change.
      return NextResponse.json({ received: true, duplicate: true })
    }

    // Phase 6 Part 15 — out-of-order protection: a late-arriving older event
    // for the same subscription must never clobber newer state.
    const lastAppliedAt = matchedProfile?.last_webhook_event_at
      ? new Date(matchedProfile.last_webhook_event_at).getTime()
      : null
    const outOfOrder = eventCreatedAt != null && lastAppliedAt != null && eventCreatedAt * 1000 < lastAppliedAt

    if (subscriptionId && !outOfOrder) {
      if (matchedProfile) {
        const planKeyFromNotes: string | undefined = sub?.notes?.plan_key
        const plan = planKeyFromNotes ? getPlan(planKeyFromNotes) : undefined
        const planInfo = plan ? { key: plan.key, memberCap: plan.memberCap } : null
        // Phase 2 Part 3 — dispatch on the explicit marker the checkout
        // itself stamped (never guessed from profile state): a NEW pay-first
        // checkout always carries notes.billing_model === 'pay_first_40day';
        // an in-flight LEGACY trial subscription never does, and keeps
        // resolving through the original, untouched function forever.
        const isPayFirst = sub?.notes?.billing_model === 'pay_first_40day'

        if (isPayFirst) {
          const paymentEntity = event?.payload?.payment?.entity
          const patch = computeIndividualPayFirstPatch({
            eventType,
            now: new Date(),
            expectedUpfrontAmountPaise: plan?.amountPaise ?? -1,
            payment: paymentEntity ? {
              status: typeof paymentEntity.status === 'string' ? paymentEntity.status : null,
              amountPaise: typeof paymentEntity.amount === 'number' ? paymentEntity.amount : null,
            } : null,
            subCurrentStart: typeof sub?.current_start === 'number' ? sub.current_start : null,
            subCurrentEnd: typeof sub?.current_end === 'number' ? sub.current_end : null,
            plan: planInfo,
            profile: {
              subscription_status: matchedProfile.subscription_status,
              individual_usage_period_start: matchedProfile.individual_usage_period_start,
              past_due_since: matchedProfile.past_due_since,
            },
          })
          if (patch) {
            // Immutability (Part 1/4): individual_usage_period_start is only
            // ever WRITTEN here if the profile doesn't already have one — a
            // renewal or a duplicate/replayed `authenticated` event must
            // never move an already-set anchor.
            const { individual_usage_period_start, ...rest } = patch
            await supabase.from('profiles').update({
              ...rest,
              ...(individual_usage_period_start && !matchedProfile.individual_usage_period_start
                ? { individual_usage_period_start }
                : {}),
              ...(eventCreatedAt ? { last_webhook_event_at: new Date(eventCreatedAt * 1000).toISOString() } : {}),
            }).eq('id', matchedProfile.id)
          }
        } else {
          // Legacy — trial-aware state transition (unchanged).
          const patch = computeIndividualSubscriptionPatch({
            eventType,
            now: new Date(),
            paidCount: typeof sub?.paid_count === 'number' ? sub.paid_count : null,
            subCurrentStart: typeof sub?.current_start === 'number' ? sub.current_start : null,
            subCurrentEnd: typeof sub?.current_end === 'number' ? sub.current_end : null,
            plan: planInfo,
            profile: { subscription_status: matchedProfile.subscription_status, trial_started_at: matchedProfile.trial_started_at, past_due_since: matchedProfile.past_due_since },
          })
          if (patch) {
            await supabase.from('profiles').update({
              ...patch,
              ...(eventCreatedAt ? { last_webhook_event_at: new Date(eventCreatedAt * 1000).toISOString() } : {}),
            }).eq('id', matchedProfile.id)
          }
        }
      } else if (matchedGymId) {
        // Org path — unchanged from pre-Phase-6 behavior.
        const newStatus = ORG_STATUS_MAP[eventType]
        if (newStatus) {
          const periodEnd = sub?.current_end ? new Date(sub.current_end * 1000).toISOString() : null
          const patch: Record<string, unknown> = { subscription_status: newStatus }
          if (periodEnd) patch.current_period_end = periodEnd
          if (eventCreatedAt) patch.last_webhook_event_at = new Date(eventCreatedAt * 1000).toISOString()
          await supabase.from('gyms').update(patch).eq('id', matchedGymId)
        }
      }
    }

    const lifecycleEvent = SUBSCRIPTION_LIFECYCLE_MAP[eventType]
    const analyticsDistinctId = matchedMemberId || matchedGymId
    if (lifecycleEvent && analyticsDistinctId && !outOfOrder) {
      await captureServerEvent({
        event: lifecycleEvent,
        distinctId: analyticsDistinctId,
        properties: matchedGymId ? { gym_id: matchedGymId } : { member_id: matchedMemberId ?? undefined },
      })
      // Serverless functions can freeze before an unflushed batch sends —
      // this is a short-lived webhook invocation, so flush before returning.
      await flushAnalytics()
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

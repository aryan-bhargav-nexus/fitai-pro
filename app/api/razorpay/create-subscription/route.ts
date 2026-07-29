import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { getPlan, paymentsEnabledFor, isPlanPurchasable, canPurchaseAudiencePlan, INDIVIDUAL_FIRST_RENEWAL_DAYS, INDIVIDUAL_BONUS_ACCESS_DAYS } from '@/lib/billing/plans'
import { createSubscription, isConfigured } from '@/lib/razorpay'
import { logError } from '@/lib/error-logger'
import { checkRateLimit } from '@/lib/rate-limit'
import { canStartIndividualCheckout } from '@/lib/individual/trialState'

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

    // Phase 6.6: resolved by (user_id, audience) — the SPECIFIC product
    // context this checkout is for — not an ambiguous "whichever row is
    // primary" lookup. A dual-context person (e.g. an existing Gym member
    // who added an Individual context) purchasing Individual must have this
    // resolve to their Individual row, never their Gym row, regardless of
    // which one is primary for them.
    const { data: profile } = await supabase
      .from('profiles')
      .select('id, gym_id, role, audience, subscription_status, razorpay_subscription_id')
      .eq('user_id', user.id)
      .eq('audience', plan.audience)
      .maybeSingle()
    if (!profile) {
      return NextResponse.json({
        error: plan.audience === 'individual'
          ? 'Add Vytal Individual to your account first.'
          : 'Profile not found for this product.',
      }, { status: 404 })
    }

    const isIndividual = plan.audience === 'individual'
    // Phase 6.5/6.6 — cross-audience isolation. Retained as a defensive
    // second check even though the audience-scoped query above already
    // makes a cross-audience match structurally impossible — belt and
    // suspenders against a future change to the query above.
    if (!canPurchaseAudiencePlan(plan.audience, profile.audience)) {
      return NextResponse.json({ error: 'This plan is only available on an Individual account.' }, { status: 403 })
    }
    if (!isIndividual && (profile.role !== 'gym_owner' || !profile.gym_id)) {
      return NextResponse.json({ error: 'Only an organisation owner can buy this plan.' }, { status: 403 })
    }

    // Go-live Part 11 — never let one Individual create a SECOND active
    // Razorpay subscription (the "Change Plan while active/trialing" duplicate
    // bug). A person already holding a non-terminal subscription is blocked
    // here with a clear, policy-accurate message; plan changes take effect
    // next cycle (cancel first to switch now), and during a trial they can
    // change only after it ends. This is a cheap fast-path check (no wasted
    // DB write) — it is NOT the race-safe enforcement point; see the atomic
    // claim below for that.
    if (isIndividual) {
      const guard = canStartIndividualCheckout({
        subscription_status: profile.subscription_status,
        razorpay_subscription_id: profile.razorpay_subscription_id,
      })
      if (!guard.allowed) {
        return NextResponse.json({ error: guard.message, reason: guard.reason }, { status: 409 })
      }
    }

    // Phase 4 Part 4 — double-checkout race fix. The fast-path guard above
    // reads `profile` once and is therefore itself racy: two nearly-
    // simultaneous requests (double-click, or a retried request racing the
    // original) can BOTH read the same pre-checkout row, BOTH pass the guard,
    // and BOTH reach Razorpay — creating two live Razorpay subscriptions
    // while the DB only remembers whichever `razorpay_subscription_id` wrote
    // last. This conditional (compare-and-swap) UPDATE is the actual
    // enforcement point: it only succeeds if the row still matches EXACTLY
    // what was just read (same subscription_status, same
    // razorpay_subscription_id) — Postgres serializes concurrent UPDATEs to
    // the same row, so of two requests racing here, only one can ever see
    // its own WHERE clause still match. The loser gets zero updated rows
    // back and is rejected here, before ever calling Razorpay — so at most
    // one Razorpay subscription is created per eligible attempt, server-
    // authoritatively, not by disabling a button client-side (the UI still
    // does that too, for UX, but it is not what makes this safe).
    // Org (gym/trainer/academy) checkout is deliberately untouched — Phase 4
    // is Individual-only; see the report's Gym Isolation section.
    if (isIndividual) {
      let claimQuery = supabase
        .from('profiles')
        .update({ subscription_status: 'pending_authorization', pending_plan_key: planKey })
        .eq('id', profile.id)
        .eq('subscription_status', profile.subscription_status)
      claimQuery = profile.razorpay_subscription_id
        ? claimQuery.eq('razorpay_subscription_id', profile.razorpay_subscription_id)
        : claimQuery.is('razorpay_subscription_id', null)
      const { data: claimedRows, error: claimErr } = await claimQuery.select('id')

      if (claimErr || !claimedRows || claimedRows.length === 0) {
        return NextResponse.json({
          error: 'A checkout is already in progress for this account. Please wait a moment and try again.',
          reason: 'checkout_in_progress',
        }, { status: 409 })
      }
    }

    // Phase 2 — pay-first launch. REPLACES the old 7-day unpaid-authorization
    // trial (Phase 6/6.7's `startAt = now + TRIAL_LENGTH_DAYS`, no upfront
    // charge) for every NEW Individual checkout, full stop — there is no
    // more "has this person ever trialed" branch here: nobody gets a free,
    // unpaid access window from this route anymore. Instead:
    //   - `addons` collects the FULL tier price upfront, as part of the
    //     authorization transaction (see lib/razorpay.ts's CONFIDENCE NOTE);
    //   - `startAt` defers the first RECURRING charge to
    //     INDIVIDUAL_FIRST_RENEWAL_DAYS (30-day cycle + 10 bonus days) from
    //     now — access itself never activates from this call; only the
    //     webhook-confirmed captured payment
    //     (computeIndividualPayFirstPatch) does that (Part 3).
    //   - `notes.billing_model: 'pay_first_40day'` is the explicit marker
    //     the webhook route dispatches on, so an in-flight LEGACY trial
    //     subscription (no such note) keeps resolving through the untouched
    //     legacy function forever (Part 6/17 — no silent migration).
    // Trainer/Academy/Gym subscriptions are entirely unaffected — this
    // branch only ever runs for `audience: 'individual'`.
    const startAt = isIndividual ? Math.floor(Date.now() / 1000) + INDIVIDUAL_FIRST_RENEWAL_DAYS * 86_400 : undefined

    let subscription: Awaited<ReturnType<typeof createSubscription>>
    try {
      subscription = await createSubscription(mapRow.razorpay_plan_id, {
        startAt,
        addons: isIndividual ? [{ itemName: `${plan.label} — first month (upfront)`, amountPaise: plan.amountPaise }] : undefined,
        notes: {
          user_id: user.id,
          profile_id: profile.id,
          gym_id: profile.gym_id || '',
          plan_key: planKey,
          ...(isIndividual ? { billing_model: 'pay_first_40day' } : {}),
        },
      })
    } catch (err) {
      // Release the claim taken above so a transient Razorpay-side failure
      // (network error, Razorpay outage) never permanently locks this person
      // out of retrying — without this, the claimed 'pending_authorization'
      // row would fail every future claim attempt forever, since nothing
      // else would ever move it back off that status.
      if (isIndividual) {
        await supabase.from('profiles').update({
          subscription_status: profile.subscription_status,
          pending_plan_key: null,
        }).eq('id', profile.id).eq('subscription_status', 'pending_authorization')
      }
      throw err
    }

    // Server state stays authoritative throughout (Phase 6 Part 5): nothing
    // here marks the person trialing, active, or entitled to anything yet —
    // that only ever happens once the webhook confirms Razorpay's own state
    // (subscription.authenticated / .activated / .charged). subscription_status
    // and pending_plan_key were already set by the atomic claim above (for
    // Individual); this only ever adds the resulting subscription id, so the
    // webhook has something to match against.
    if (isIndividual) {
      await supabase.from('profiles').update({
        razorpay_subscription_id: subscription.id,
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
      // The amount collected today: for Individual this IS the recurring
      // monthly amount, just charged upfront as the addon (Part 2) instead
      // of deferred — never a separately-computed number.
      amount: plan.amountPaise,
      planLabel: plan.label,
      priceInr: plan.priceInr,
      ...(isIndividual ? {
        payFirst: true,
        bonusDays: INDIVIDUAL_BONUS_ACCESS_DAYS,
        firstRenewalAt: new Date((startAt as number) * 1000).toISOString(),
      } : {}),
    })
  } catch (err) {
    await logError('razorpay:create-subscription', err, { severity: 'error' })
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Could not start checkout' }, { status: 500 })
  }
}

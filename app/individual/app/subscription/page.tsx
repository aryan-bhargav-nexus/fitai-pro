import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { INDIVIDUAL_COLORS } from '@/components/individual/palette'
import { getPlan, TRIAL_LENGTH_DAYS, PAST_DUE_GRACE_DAYS } from '@/lib/billing/plans'
import { getBcaEntitlement, getRegenerationEntitlement } from '@/lib/individual/entitlements'
import { getEffectiveEntitlementTier, isPastDueGraceActive } from '@/lib/individual/trialState'
import CancelSubscriptionButton from '@/components/individual-app/CancelSubscriptionButton'

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

// Subscription — "What am I paying for, and what does it unlocks?" (Phase
// 0.3, Section 4). Phase 6 Part 20: real trial status, real first-charge
// date, real BCA/regeneration usage against real allowances — every number
// here is read from the same server-authoritative state the entitlement
// checks themselves enforce, never a separately-maintained display copy.
//
// Phase 6.7 Part 14: `plan_tier` is the SELECTED plan (what begins after the
// trial); `effectiveTier` is what's actually granted right now (always
// Starter while trialing — Phase 6.7 Part 4). This page must never show
// "Current plan: Pro" while the person is still on the Starter trial — see
// the "Current access" vs "Selected plan after trial" split below.
export default async function IndividualSubscriptionPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role, plan_tier, subscription_status, current_period_end, current_period_start, trial_started_at, trial_ends_at, first_charge_due_at, pending_plan_key, razorpay_subscription_id, past_due_since, access_source, access_type, complimentary_expires_at')
    .eq('user_id', user!.id)
    .eq('audience', 'individual')
    .single()

  if (!profile) {
    return <div className="max-w-xl"><p className="text-white/50 text-sm">Could not load your subscription.</p></div>
  }

  const status = profile.subscription_status || 'inactive'
  const isFree = status === 'inactive' && (!profile.plan_tier || profile.plan_tier === 'free')
  const isTrialing = status === 'trialing'
  const isTrialCancelled = status === 'trial_cancelled'
  const isActive = status === 'active'
  const isPastDue = status === 'past_due'
  const isPendingAuth = status === 'pending_authorization'
  // Hand-granted complimentary access (e.g. an influencer gift) — a THIRD,
  // independent path alongside trial/billing, so it gets its own display
  // branch rather than being folded into isActive (status stays 'inactive'
  // for these rows; see supabase/individual-complimentary-access.sql).
  const isComplimentary = profile.access_type === 'complimentary'
    && Boolean(profile.complimentary_expires_at)
    && new Date(profile.complimentary_expires_at as string).getTime() > Date.now()

  const now = new Date()
  const effectiveTier = getEffectiveEntitlementTier({ subscription_status: status, plan_tier: profile.plan_tier, trial_ends_at: profile.trial_ends_at, past_due_since: profile.past_due_since, complimentary_expires_at: profile.complimentary_expires_at }, now)
  const plan = effectiveTier ? getPlan(effectiveTier) : null // what's actually granted right now
  // The plan selected for POST-TRIAL billing — during trialing/trial_cancelled
  // this can differ from `plan` (e.g. selected Pro, currently on Starter).
  const selectedPlan = profile.plan_tier ? getPlan(profile.plan_tier) : null
  // Go-live Part 10 — within the grace window the person keeps access (banner
  // reassures); once it closes, entitlements pause (no data is ever deleted).
  const inPastDueGrace = isPastDue && isPastDueGraceActive({ past_due_since: profile.past_due_since }, now)

  const [bcaEntitlement, regenEntitlement] = effectiveTier
    ? await Promise.all([
        getBcaEntitlement(supabase, profile as never),
        getRegenerationEntitlement(supabase, profile as never),
      ])
    : [null, null]

  return (
    <div className="max-w-xl">
      <h1 className="font-syne font-black text-2xl md:text-3xl text-white mb-1">Subscription</h1>
      <p className="text-white/40 text-sm mb-8">What you&rsquo;re on, and what it unlocks.</p>

      <div className="rounded-2xl p-6 mb-6" style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}>
        <div className="flex items-center justify-between mb-1">
          <div className="text-xs font-bold uppercase tracking-widest" style={{ color: INDIVIDUAL_COLORS.emerald }}>
            {(isTrialing || isTrialCancelled) ? 'Current access' : 'Current plan'}
          </div>
          {isTrialing && (
            <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-full" style={{ background: 'rgba(59,130,246,0.15)', color: INDIVIDUAL_COLORS.blue }}>
              Free trial
            </span>
          )}
          {isTrialCancelled && (
            <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-full" style={{ background: 'rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.5)' }}>
              Trial cancelled
            </span>
          )}
          {isPastDue && (
            <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-full" style={{ background: 'rgba(239,68,68,0.15)', color: '#F87171' }}>
              Payment issue
            </span>
          )}
          {isComplimentary && (
            <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-full" style={{ background: 'rgba(16,185,129,0.15)', color: INDIVIDUAL_COLORS.emerald }}>
              Complimentary
            </span>
          )}
        </div>
        {/* Phase 6.7 Part 14 — never render the SELECTED plan's label here
            while trialing/trial_cancelled; `plan` is already the effective
            (Starter) tier for those two statuses, never the selected one. */}
        <div className="text-white font-syne font-bold text-2xl mb-2">
          {(isTrialing || isTrialCancelled)
            ? `${plan?.label || 'Starter'} Trial`
            : plan?.label || (isPendingAuth ? 'Awaiting authorization' : 'Free preview')}
        </div>

        {isFree && (
          <p className="text-white/40 text-sm">One free BCA analysis and plan generation to try Vytal Individual.</p>
        )}
        {isComplimentary && (
          <p className="text-white/50 text-sm">
            Gifted access — no payment method on file, never billed. Full {plan?.label || 'Elite'} access through <strong className="text-white">{fmtDate(profile.complimentary_expires_at as string)}</strong>, then reverts to the free preview. Nothing you&rsquo;ve created is ever affected.
          </p>
        )}
        {isPendingAuth && (
          <p className="text-white/40 text-sm">
            We&rsquo;re waiting for your bank/payment app to confirm your {getPlan(profile.pending_plan_key || '')?.label || 'selected plan'} authorization. This can take a few minutes — refresh this page shortly.
          </p>
        )}
        {isTrialing && profile.trial_ends_at && (
          <div className="text-white/50 text-sm space-y-1.5">
            <p>Your {TRIAL_LENGTH_DAYS}-day Starter trial ends <strong className="text-white">{fmtDate(profile.trial_ends_at)}</strong>.</p>
            {selectedPlan && (
              <div className="pt-2 mt-2 space-y-1" style={{ borderTop: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}>
                <div className="flex justify-between"><span className="text-white/40">Selected plan after trial</span><span className="text-white">{selectedPlan.label}</span></div>
                <div className="flex justify-between"><span className="text-white/40">Upcoming price</span><span className="text-white">₹{selectedPlan.priceInr}/month</span></div>
                <div className="flex justify-between"><span className="text-white/40">Expected first charge</span><span className="text-white">{fmtDate(profile.first_charge_due_at || profile.trial_ends_at)}</span></div>
                <div className="flex justify-between"><span className="text-white/40">Auto-renewal</span><span className="text-white">Enabled — cancel any time before your first charge to avoid billing</span></div>
              </div>
            )}
          </div>
        )}
        {isTrialCancelled && profile.trial_ends_at && (
          <p className="text-white/50 text-sm">
            Cancelled — you keep Starter access until <strong className="text-white">{fmtDate(profile.trial_ends_at)}</strong>. You will not be charged, and your {selectedPlan?.label || 'selected'} selection will not begin.
          </p>
        )}
        {isActive && plan && (
          <p className="text-white/40 text-sm">₹{plan.priceInr}/month</p>
        )}
        {isActive && profile.current_period_end && (
          <p className="text-white/25 text-xs mt-3">Renews {fmtDate(profile.current_period_end)}</p>
        )}
        {isPastDue && (
          <p className="text-white/50 text-sm">
            {inPastDueGrace
              ? <>Your last payment didn&rsquo;t go through. You still have full access for a short {PAST_DUE_GRACE_DAYS}-day grace period — please update your payment method in your bank/UPI app to avoid interruption. Nothing you&rsquo;ve created is affected.</>
              : <>Your last payment didn&rsquo;t go through and the {PAST_DUE_GRACE_DAYS}-day grace period has ended, so premium features are paused. Your data, history and progress are all safe — access is restored automatically once a payment succeeds.</>}
          </p>
        )}

        <div className="flex items-center gap-3 mt-5">
          <Link
            href="/upgrade"
            className="inline-block px-5 py-2.5 rounded-xl font-semibold text-black text-sm"
            style={{ background: INDIVIDUAL_COLORS.gradient }}
          >
            {isFree || isPendingAuth || isComplimentary ? 'Choose a plan' : 'Change plan'}
          </Link>
          {(isTrialing || isActive || isPastDue) && (
            <CancelSubscriptionButton isTrialing={isTrialing} trialEndsAt={profile.trial_ends_at} />
          )}
        </div>
        {/* Go-live Part 11 — set expectations before they open /upgrade, and
            never imply a second subscription can be started mid-cycle. */}
        {(isTrialing || isTrialCancelled) && (
          <p className="text-white/30 text-xs mt-3">You can change your plan once your trial ends.</p>
        )}
        {(isActive || isPastDue) && (
          <p className="text-white/30 text-xs mt-3">Plan changes take effect from your next billing cycle. To switch sooner, cancel first and choose a new plan.</p>
        )}
      </div>

      {effectiveTier && plan && (
        <div className="rounded-2xl overflow-hidden mb-6" style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}>
          <div className="px-5 py-4" style={{ borderBottom: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}>
            <div className="flex items-center justify-between mb-1.5">
              <div className="text-white/70 text-sm font-medium">BCA analyses</div>
              <div className="text-white/50 text-xs">{bcaEntitlement?.used ?? 0} of {bcaEntitlement?.cap ?? 0} used</div>
            </div>
            <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.08)' }}>
              <div className="h-full rounded-full" style={{ width: `${bcaEntitlement?.cap ? Math.min(100, (bcaEntitlement.used / bcaEntitlement.cap) * 100) : 0}%`, background: INDIVIDUAL_COLORS.gradient }} />
            </div>
          </div>
          <div className="px-5 py-4">
            <div className="flex items-center justify-between mb-1.5">
              <div className="text-white/70 text-sm font-medium">Plan regenerations</div>
              <div className="text-white/50 text-xs">{regenEntitlement?.used ?? 0} of {regenEntitlement?.cap ?? 0} used</div>
            </div>
            <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.08)' }}>
              <div className="h-full rounded-full" style={{ width: `${regenEntitlement?.cap ? Math.min(100, (regenEntitlement.used / regenEntitlement.cap) * 100) : 0}%`, background: INDIVIDUAL_COLORS.gradient }} />
            </div>
          </div>
        </div>
      )}

      <div className="rounded-2xl overflow-hidden" style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}>
        <div className="flex items-center justify-between px-5 py-4">
          <div>
            <div className="text-white/60 text-sm font-medium">Billing history</div>
            <div className="text-white/25 text-xs mt-0.5">Past invoices and payment methods</div>
          </div>
          <span className="text-white/20 text-[10px] uppercase tracking-widest shrink-0 ml-4">Coming soon</span>
        </div>
      </div>
    </div>
  )
}

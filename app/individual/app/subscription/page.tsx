import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { INDIVIDUAL_COLORS } from '@/components/individual/palette'
import { getPlan } from '@/lib/billing/plans'

// Subscription — "What am I paying for, and what does it unlock?" (Phase
// 0.3, Section 4). Real tier + real upgrade path (existing /upgrade, already
// wired to Razorpay) — no fabricated billing-management UI ahead of Phase 6.
export default async function IndividualSubscriptionPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: profile } = await supabase
    .from('profiles')
    .select('plan_tier, subscription_status, current_period_end')
    .eq('user_id', user!.id)
    .single()

  const isFree = !profile?.plan_tier || profile.plan_tier === 'free'
  const plan = isFree ? null : getPlan(profile?.plan_tier || undefined)

  return (
    <div className="max-w-xl">
      <h1 className="font-syne font-black text-2xl md:text-3xl text-white mb-1">Subscription</h1>
      <p className="text-white/40 text-sm mb-8">What you&rsquo;re on, and what it unlocks.</p>

      <div className="rounded-2xl p-6 mb-6" style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}>
        <div className="text-xs font-bold uppercase tracking-widest mb-1" style={{ color: INDIVIDUAL_COLORS.emerald }}>Current plan</div>
        <div className="text-white font-syne font-bold text-2xl mb-2">{isFree ? 'Free preview' : plan?.label || profile?.plan_tier}</div>
        <p className="text-white/40 text-sm">
          {isFree
            ? 'One free BCA analysis and plan generation to try Vytal Individual.'
            : `${plan?.scansPerMonth ?? '—'} plan refreshes / month · ₹${plan?.priceInr ?? '—'}/month`}
        </p>
        {profile?.current_period_end && !isFree && (
          <p className="text-white/25 text-xs mt-3">Renews {new Date(profile.current_period_end).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
        )}
        <Link
          href="/upgrade"
          className="inline-block mt-5 px-5 py-2.5 rounded-xl font-semibold text-black text-sm"
          style={{ background: INDIVIDUAL_COLORS.gradient }}
        >
          {isFree ? 'Upgrade plan' : 'Change plan'}
        </Link>
      </div>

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

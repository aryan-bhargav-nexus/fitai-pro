'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import toast from 'react-hot-toast'
import LoadingSpinner from '@/components/ui/LoadingSpinner'
import { plansForAudience, TRIAL_LENGTH_DAYS } from '@/lib/billing/plans'
import { resolveInitialTier, INDIVIDUAL_TIER_STORAGE_KEY } from '@/lib/individual/tierSelection'

// Launch phase — PLAN SELECTION PERSISTENCE. If the person picked a tier
// earlier (the public pricing section, before signing up), pre-select it
// here instead of always defaulting to the highlighted plan — pure UX
// convenience, read once at mount. `subscribe()` below still only ever
// sends the resulting `tier` KEY to the server, which independently
// re-resolves price/plan_id from lib/billing/plans.ts — this never becomes
// a trusted amount.
function initialTierFromStorage(validKeys: string[], fallback: string): string {
  if (typeof window === 'undefined') return fallback
  let stored: string | null = null
  try { stored = window.sessionStorage.getItem(INDIVIDUAL_TIER_STORAGE_KEY) } catch {}
  return resolveInitialTier(null, stored, validKeys, fallback)
}

function loadRazorpay(): Promise<boolean> {
  return new Promise(resolve => {
    if (typeof window !== 'undefined' && (window as any).Razorpay) return resolve(true)
    const s = document.createElement('script')
    s.src = 'https://checkout.razorpay.com/v1/checkout.js'
    s.onload = () => resolve(true)
    s.onerror = () => resolve(false)
    document.body.appendChild(s)
  })
}

const inr = (n: number) => '₹' + n.toLocaleString('en-IN')

// Phase 6 Part 4/6/21, reconciled by Phase 6.7 Part 13 — the Individual
// trial-first checkout. Establishes Razorpay recurring-payment authorization;
// the actual trial does not activate here (that only happens once the
// webhook confirms authorization — Phase 6 Part 5) — this page only ever
// reports that authorization was *submitted*, never that a trial or
// subscription is now active.
//
// Phase 6.7 Part 4/13: the trial ALWAYS grants Starter access, whichever
// plan is selected here — this page must never claim the selected plan
// itself is usable during the trial, only that it's what begins afterward.
export default function UpgradePage() {
  const router = useRouter()
  const plans = plansForAudience('individual')
  const defaultTier = plans.find(p => p.highlight)?.key || plans[0]?.key || 'individual_pro'
  const [tier, setTier] = useState<string>(() => initialTierFromStorage(plans.map(p => p.key), defaultTier))
  const [loading, setLoading] = useState(false)

  const selected = plans.find(p => p.key === tier)

  const subscribe = async () => {
    setLoading(true)
    const ok = await loadRazorpay()
    if (!ok) { toast.error('Could not load the payment window. Please try again.'); setLoading(false); return }
    const res = await fetch('/api/razorpay/create-subscription', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ planKey: tier }),
    })
    const sub = await res.json()
    if (!res.ok || !sub.subscriptionId) {
      toast.error(sub.error || 'Could not start checkout. Please sign in and try again.')
      setLoading(false)
      return
    }
    const rzp = new (window as any).Razorpay({
      key: sub.keyId,
      subscription_id: sub.subscriptionId,
      name: 'Vytal',
      description: sub.trial
        ? `${TRIAL_LENGTH_DAYS}-day free trial of Vytal Starter, then ${sub.planLabel} at ${inr(sub.priceInr)}/month`
        : `Vytal ${sub.planLabel} — ${inr(sub.priceInr)}/month`,
      theme: { color: '#3B82F6' },
      handler: () => {
        toast.success(
          sub.trial
            ? `Authorization confirmed — enjoy ${TRIAL_LENGTH_DAYS} days of Vytal Starter. Your ${sub.planLabel} subscription begins automatically after.`
            : 'Authorization confirmed — activating your subscription.',
        )
        router.push('/individual/app/subscription')
      },
      modal: { ondismiss: () => { setLoading(false) } },
    })
    rzp.open()
  }

  return (
    <div className="min-h-screen" style={{ background: '#000' }}>
      <div className="max-w-4xl mx-auto px-6 py-14">
        <Link href="/individual/app" className="text-white/40 hover:text-white text-sm">← Back to Vytal</Link>
        <h1 className="font-syne font-black text-3xl md:text-4xl text-white mt-8 mb-2">Choose your plan</h1>
        <p className="text-white/40 mb-10">Start with {TRIAL_LENGTH_DAYS} days of Vytal Starter, free. Choose the plan you want below for what begins automatically after your trial — we&rsquo;ll ask you to authorize recurring payment now, but you won&rsquo;t be charged until the trial ends.</p>

        <div className="grid sm:grid-cols-3 gap-4 mb-10">
          {plans.map(p => {
            const active = p.key === tier
            return (
              <button
                key={p.key}
                type="button"
                onClick={() => setTier(p.key)}
                className="rounded-2xl p-6 text-left transition-all"
                style={{
                  background: active ? 'rgba(59,130,246,0.12)' : '#0d0d0d',
                  border: `1px solid ${active ? 'rgba(59,130,246,0.6)' : '#1a1a1a'}`,
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-white font-semibold">{p.label}</span>
                  {p.highlight && <span className="text-[11px] font-bold px-2 py-0.5 rounded-full text-black" style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)' }}>Popular</span>}
                </div>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="font-syne font-black text-3xl text-white">{inr(p.priceInr)}</span>
                  <span className="text-white/40 text-sm">/mo</span>
                </div>
                <div className="text-white/50 text-sm mt-3 space-y-0.5">
                  <div>{p.bcaPerMonth ?? 0} BCA {p.bcaPerMonth === 1 ? 'analysis' : 'analyses'} / month</div>
                  <div>{p.regenerationsPerMonth ?? 0} plan regeneration{p.regenerationsPerMonth === 1 ? '' : 's'} / month</div>
                </div>
                <div className="text-white/30 text-[11px] mt-3">
                  ₹{p.priceInr}/mo after your {TRIAL_LENGTH_DAYS}-day Starter trial
                </div>
              </button>
            )
          })}
        </div>

        <button
          onClick={subscribe}
          disabled={loading}
          className="w-full sm:w-auto px-10 py-4 rounded-xl font-bold text-black text-base inline-flex items-center justify-center gap-3"
          style={{ background: loading ? 'rgba(59,130,246,0.5)' : 'linear-gradient(135deg, #3B82F6, #22D3EE)', boxShadow: loading ? 'none' : '0 0 30px rgba(59,130,246,0.3)' }}
        >
          {loading ? (<><LoadingSpinner size={20} />Please wait...</>) : (`Start free Starter trial — then ${inr(selected?.priceInr || 0)}/mo →`)}
        </button>
        <p className="text-white/25 text-xs mt-4">
          Your {TRIAL_LENGTH_DAYS}-day trial includes Vytal Starter access. After the trial, your {selected?.label || 'selected'} subscription begins automatically at {inr(selected?.priceInr || 0)}/month unless you cancel. Cancel any time during your trial and you won&rsquo;t be charged.
        </p>
      </div>
    </div>
  )
}

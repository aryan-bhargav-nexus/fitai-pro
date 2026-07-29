'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import toast from 'react-hot-toast'
import LoadingSpinner from '@/components/ui/LoadingSpinner'
import { plansForAudience, INDIVIDUAL_BONUS_ACCESS_DAYS } from '@/lib/billing/plans'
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
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

type Phase = 'selecting' | 'opening' | 'pending' | 'success' | 'failed'

// Phase 2 — pay-first Individual checkout. REPLACES the old "authorize now,
// first charge after a free trial" page entirely: the full tier price is
// charged TODAY as part of the same Razorpay Checkout authorization (Part
// 2), and access activates only once the server has webhook-confirmed that
// charge (Part 3) — this page NEVER treats Checkout's own success callback
// as proof of anything (Part 3/11: "Access must NOT activate merely because
// ... Checkout callback fired"). Between "Checkout closed" and "webhook
// landed" there is a real, sometimes multi-second gap (Part 12) — this page
// shows an honest "Confirming your payment…" state and polls
// /api/individual/billing-status rather than redirecting straight into the
// app.
export default function UpgradePage() {
  const router = useRouter()
  const plans = plansForAudience('individual')
  const defaultTier = plans.find(p => p.highlight)?.key || plans[0]?.key || 'individual_pro'
  const [tier, setTier] = useState<string>(() => initialTierFromStorage(plans.map(p => p.key), defaultTier))
  const [phase, setPhase] = useState<Phase>('selecting')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [successInfo, setSuccessInfo] = useState<{ planLabel: string; nextBillingDate: string | null } | null>(null)
  const [pollTimedOut, setPollTimedOut] = useState(false)
  const pollTimer = useRef<ReturnType<typeof setInterval> | null>(null)
  const pollDeadline = useRef<number>(0)

  const selected = plans.find(p => p.key === tier)

  useEffect(() => () => { if (pollTimer.current) clearInterval(pollTimer.current) }, [])

  // Part 12 — poll the server-authoritative billing status rather than
  // trusting the Checkout callback. Stops itself after ~2 minutes (webhook
  // delivery is normally seconds, occasionally longer) with a "still being
  // confirmed" state that is explicitly NOT a failure state (Part 12/13:
  // never say "Payment failed" unless failure is actually known).
  const startPolling = () => {
    pollDeadline.current = Date.now() + 120_000
    setPollTimedOut(false)
    pollTimer.current = setInterval(async () => {
      try {
        const res = await fetch('/api/individual/billing-status')
        if (res.ok) {
          const data = await res.json()
          if (data.active) {
            if (pollTimer.current) clearInterval(pollTimer.current)
            setSuccessInfo({ planLabel: data.planLabel || selected?.label || '', nextBillingDate: data.nextBillingDate })
            setPhase('success')
            return
          }
        }
      } catch {
        // transient network error — keep polling until the deadline
      }
      if (Date.now() >= pollDeadline.current) {
        if (pollTimer.current) clearInterval(pollTimer.current)
        // Not a failure — just not confirmed yet (Part 12).
        setPollTimedOut(true)
      }
    }, 3000)
  }

  const subscribe = async () => {
    setErrorMsg(null)
    setPhase('opening')
    const ok = await loadRazorpay()
    if (!ok) { setErrorMsg('Could not load the payment window. Please try again.'); setPhase('selecting'); return }

    const res = await fetch('/api/razorpay/create-subscription', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ planKey: tier }),
    })
    const sub = await res.json()
    if (!res.ok || !sub.subscriptionId) {
      // Part 13/14 — a pending subscription already existing (including the
      // double-checkout race guard, Phase 4 Part 4) is not a generic error:
      // keep the tier selected, explain what's actually happening, never
      // imply the checkout itself is broken.
      if (sub.reason === 'trial_in_progress' || sub.reason === 'already_subscribed') {
        setErrorMsg(sub.error || 'You already have a subscription in progress.')
      } else if (sub.reason === 'checkout_in_progress') {
        setErrorMsg(sub.error || 'A checkout is already in progress. Please wait a moment and try again.')
      } else {
        setErrorMsg(sub.error || 'Could not start checkout. Please try again.')
      }
      setPhase('selecting')
      return
    }

    const rzp = new (window as any).Razorpay({
      key: sub.keyId,
      subscription_id: sub.subscriptionId,
      name: 'Vytal',
      description: `Vytal ${sub.planLabel} — ${inr(sub.priceInr)}/month, paid today`,
      theme: { color: '#3B82F6' },
      handler: () => {
        // Deliberately NOT navigating into the app here — Checkout firing its
        // success callback is never proof the server has confirmed the
        // payment (Part 3/11). Show the honest "confirming" state and poll.
        setPhase('pending')
        startPolling()
      },
      modal: {
        // Part 13 — dismissed checkout: keep the tier selected, let them retry.
        ondismiss: () => { setPhase('selecting') },
      },
    })
    rzp.on?.('payment.failed', () => {
      setErrorMsg('Your payment did not go through. No charge was made — you can try again.')
      setPhase('failed')
    })
    rzp.open()
  }

  if (phase === 'success' && successInfo) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: '#000' }}>
        <div className="max-w-md mx-auto px-6 py-14 text-center">
          <div className="text-5xl mb-6">✓</div>
          <h1 className="font-syne font-black text-3xl text-white mb-3">You&rsquo;re in.</h1>
          <p className="text-white/60 text-base mb-1">{successInfo.planLabel} is active.</p>
          <p className="text-white/40 text-sm mb-8">
            Your first {30 + INDIVIDUAL_BONUS_ACCESS_DAYS} days include {INDIVIDUAL_BONUS_ACCESS_DAYS} bonus days.
          </p>
          {successInfo.nextBillingDate && (
            <p className="text-white/30 text-xs mb-10">Next payment: {fmtDate(successInfo.nextBillingDate)}</p>
          )}
          <button
            onClick={() => router.push('/individual/onboarding')}
            className="px-10 py-4 rounded-xl font-bold text-black text-base"
            style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)', boxShadow: '0 0 30px rgba(59,130,246,0.3)' }}
          >
            Continue setup →
          </button>
        </div>
      </div>
    )
  }

  if (phase === 'pending') {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: '#000' }}>
        <div className="max-w-md mx-auto px-6 py-14 text-center">
          <LoadingSpinner size={36} />
          <h1 className="font-syne font-black text-2xl text-white mt-6 mb-3">
            {pollTimedOut ? 'Payment is still being confirmed.' : 'Confirming your payment…'}
          </h1>
          <p className="text-white/40 text-sm mb-8">
            {pollTimedOut
              ? "This can occasionally take a little longer than usual. It's safe to check back here shortly — your payment is not lost, and you have not been charged twice."
              : "This usually takes a few seconds. Don't close this page."}
          </p>
          {pollTimedOut && (
            <button
              onClick={() => startPolling()}
              className="px-8 py-3.5 rounded-xl font-semibold text-white text-sm"
              style={{ background: '#0d0d0d', border: '1px solid #1a1a1a' }}
            >
              Check again
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen" style={{ background: '#000' }}>
      <div className="max-w-4xl mx-auto px-6 py-14">
        <Link href="/individual/app" className="text-white/40 hover:text-white text-sm">← Back to Vytal</Link>
        <h1 className="font-syne font-black text-3xl md:text-4xl text-white mt-8 mb-2">Choose your plan</h1>
        <p className="text-white/40 mb-10">
          Pay today and get full access immediately. Your first month includes {INDIVIDUAL_BONUS_ACCESS_DAYS} bonus days —
          your next payment isn&rsquo;t until day {30 + INDIVIDUAL_BONUS_ACCESS_DAYS}, then billed monthly.
        </p>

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
                  Pay {inr(p.priceInr)} today · next payment in {30 + INDIVIDUAL_BONUS_ACCESS_DAYS} days · then billed monthly
                </div>
              </button>
            )
          })}
        </div>

        {errorMsg && (
          <div className="mb-6 px-4 py-3 rounded-xl text-sm" style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#F87171' }}>
            {errorMsg}
          </div>
        )}

        <button
          onClick={subscribe}
          disabled={phase === 'opening'}
          className="w-full sm:w-auto px-10 py-4 rounded-xl font-bold text-black text-base inline-flex items-center justify-center gap-3"
          style={{ background: phase === 'opening' ? 'rgba(59,130,246,0.5)' : 'linear-gradient(135deg, #3B82F6, #22D3EE)', boxShadow: phase === 'opening' ? 'none' : '0 0 30px rgba(59,130,246,0.3)' }}
        >
          {phase === 'opening' ? (<><LoadingSpinner size={20} />Please wait...</>) : (`Pay ${inr(selected?.priceInr || 0)} today →`)}
        </button>
        <p className="text-white/25 text-xs mt-4">
          You&rsquo;re charged {inr(selected?.priceInr || 0)} today for {selected?.label || 'your selected plan'}. Your next payment is in{' '}
          {30 + INDIVIDUAL_BONUS_ACCESS_DAYS} days, then monthly after that. Cancel any time from Subscription settings.
        </p>
      </div>
    </div>
  )
}

'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import toast from 'react-hot-toast'
import LoadingSpinner from '@/components/ui/LoadingSpinner'
import { plansForAudience } from '@/lib/billing/plans'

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

export default function UpgradePage() {
  const router = useRouter()
  const plans = plansForAudience('individual')
  const [tier, setTier] = useState<string>(plans.find(p => p.highlight)?.key || plans[0]?.key || 'individual_pro')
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
      description: `Vytal ${sub.planLabel} — ${inr(sub.priceInr)}/month`,
      theme: { color: '#3B82F6' },
      handler: () => { toast.success('You’re subscribed! Unlocking your full plan…'); router.push('/member-dashboard') },
      modal: { ondismiss: () => { setLoading(false) } },
    })
    rzp.open()
  }

  return (
    <div className="min-h-screen" style={{ background: '#000' }}>
      <div className="max-w-4xl mx-auto px-6 py-14">
        <Link href="/member-dashboard" className="text-white/40 hover:text-white text-sm">← Back to dashboard</Link>
        <h1 className="font-syne font-black text-3xl md:text-4xl text-white mt-8 mb-2">Unlock your full plan</h1>
        <p className="text-white/40 mb-10">Pick a plan to unlock your full weekly programme, personalised nutrition, your complete assessment, and monthly re-scans.</p>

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
                <div className="text-white/50 text-sm mt-3">{p.scansPerMonth} plan scans / month</div>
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
          {loading ? (<><LoadingSpinner size={20} />Please wait...</>) : (`Subscribe — ${inr(selected?.priceInr || 0)}/mo →`)}
        </button>
        <p className="text-white/25 text-xs mt-4">Billed monthly in ₹. Cancel anytime.</p>
      </div>
    </div>
  )
}

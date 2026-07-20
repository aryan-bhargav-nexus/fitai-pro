'use client'

import { Suspense, useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import LoadingSpinner from '@/components/ui/LoadingSpinner'
import { plansForAudience, type PlanAudience, paymentsEnabledFor } from '@/lib/billing/plans'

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

const AUD: Record<string, { title: string; org: string; accent: string }> = {
  gym: { title: 'your gym', org: 'Gym name', accent: '#3B82F6' },
  academy: { title: 'your academy', org: 'Academy name', accent: '#22D3EE' },
  trainer: { title: 'your practice', org: 'Practice / your name', accent: '#60A5FA' },
}

const inr = (n: number) => '₹' + n.toLocaleString('en-IN')

function GetStartedInner() {
  const router = useRouter()
  const params = useSearchParams()
  const audience = (['gym', 'academy', 'trainer'].includes(params.get('audience') || '') ? params.get('audience') : 'gym') as PlanAudience
  const meta = AUD[audience]
  const plans = plansForAudience(audience)

  const tierParam = params.get('tier')
  const defaultTier = plans.find(p => p.highlight)?.key || plans[0]?.key || ''
  const initial = tierParam && plans.some(p => p.key === tierParam) ? tierParam : defaultTier

  const [tier, setTier] = useState<string>(initial)
  const [orgName, setOrgName] = useState('')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [agreed, setAgreed] = useState(false)
  const [loading, setLoading] = useState(false)

  // Owner audiences aren't on paid checkout yet — send them to the waitlist.
  useEffect(() => {
    if (!paymentsEnabledFor(audience)) router.replace(`/${audience === 'gym' ? 'gyms' : audience === 'academy' ? 'academies' : 'trainers'}`)
  }, [router, audience])

  const focus = (e: React.FocusEvent<HTMLInputElement>) => (e.target.style.borderColor = `${meta.accent}88`)
  const blur = (e: React.FocusEvent<HTMLInputElement>) => (e.target.style.borderColor = '#1a1a1a')

  const selectedPlan = plans.find(p => p.key === tier)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password.length < 8) { toast.error('Password must be at least 8 characters.'); return }
    if (!agreed) { toast.error('Please accept the beta & liability notice to continue.'); return }
    setLoading(true)
    try {
      const res = await fetch('/api/signup-org', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, orgName, audience, agreedToPolicies: agreed }),
      })
      const data = await res.json()
      if (!res.ok) { toast.error(data.error || 'Could not create your account.'); setLoading(false); return }

      const supabase = createClient()
      const { error: signInErr } = await supabase.auth.signInWithPassword({ email, password })
      if (signInErr) { toast.success('Account created! Please sign in.'); router.push('/login'); return }

      await startCheckout()
    } catch {
      toast.error('An unexpected error occurred.')
      setLoading(false)
    }
  }

  const startCheckout = async () => {
    const ok = await loadRazorpay()
    if (!ok) { toast.error('Could not load the payment window. Please try again.'); setLoading(false); return }
    const res = await fetch('/api/razorpay/create-subscription', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ planKey: tier }),
    })
    const sub = await res.json()
    if (!res.ok || !sub.subscriptionId) { toast.error(sub.error || 'Could not start checkout.'); setLoading(false); return }
    const rzp = new (window as any).Razorpay({
      key: sub.keyId,
      subscription_id: sub.subscriptionId,
      name: 'Vytal',
      description: `${orgName} — ${sub.planLabel} (${inr(sub.priceInr)}/mo)`,
      prefill: { name, email },
      theme: { color: meta.accent },
      handler: () => { toast.success('Payment successful! Opening your dashboard…'); router.push('/gym-dashboard') },
      modal: { ondismiss: () => { setLoading(false); toast('Payment cancelled — complete it anytime to activate your plan.') } },
    })
    rzp.open()
  }

  if (!paymentsEnabledFor(audience)) return <div className="min-h-screen bg-black" />

  return (
    <div className="min-h-screen" style={{ background: '#000' }}>
      <div className="max-w-5xl mx-auto px-6 py-14">
        <Link href="/" className="font-syne font-black text-3xl" style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Vytal</Link>

        <h1 className="font-syne font-black text-3xl md:text-4xl text-white mt-10 mb-2">Set up {meta.title}</h1>
        <p className="text-white/40 mb-10">Pick a plan, create your account, and pay — your dashboard opens the moment payment clears.</p>

        <div className="grid lg:grid-cols-2 gap-10">
          {/* Plan picker */}
          <div>
            <div className="text-xs font-bold uppercase tracking-widest mb-4" style={{ color: meta.accent }}>Choose your plan</div>
            <div className="space-y-3">
              {plans.map(p => {
                const active = p.key === tier && !p.provisionalPricing
                return (
                  <button
                    key={p.key}
                    type="button"
                    disabled={p.provisionalPricing}
                    onClick={() => !p.provisionalPricing && setTier(p.key)}
                    className="w-full flex items-center justify-between rounded-2xl p-5 text-left transition-all disabled:cursor-not-allowed"
                    style={{
                      background: active ? `${meta.accent}14` : '#0d0d0d',
                      border: `1px solid ${active ? `${meta.accent}99` : '#1a1a1a'}`,
                      opacity: p.provisionalPricing ? 0.5 : 1,
                    }}
                  >
                    <div>
                      <div className="text-white font-semibold">{p.label}</div>
                      {p.highlight && !p.provisionalPricing && <div className="text-xs mt-0.5" style={{ color: meta.accent }}>Most popular</div>}
                      {p.provisionalPricing && <div className="text-xs mt-0.5 text-white/35">Pricing coming soon</div>}
                    </div>
                    <div className="text-right">
                      <span className="font-syne font-black text-2xl text-white">{inr(p.priceInr)}</span>
                      <span className="text-white/40 text-sm">/mo</span>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Account form */}
          <div>
            <div className="text-xs font-bold uppercase tracking-widest mb-4" style={{ color: meta.accent }}>Your details</div>
            <form onSubmit={handleSubmit} className="space-y-4">
              {[
                { label: meta.org, val: orgName, set: setOrgName, type: 'text', ph: meta.org },
                { label: 'Your name', val: name, set: setName, type: 'text', ph: 'Your name' },
                { label: 'Email', val: email, set: setEmail, type: 'email', ph: 'you@email.com' },
                { label: 'Password', val: password, set: setPassword, type: 'password', ph: 'At least 8 characters' },
              ].map((f, i) => (
                <div key={i}>
                  <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">{f.label}</label>
                  <input
                    type={f.type}
                    value={f.val}
                    onChange={e => f.set(e.target.value)}
                    required
                    placeholder={f.ph}
                    className="w-full px-4 py-3.5 rounded-xl text-white text-sm"
                    style={{ background: '#111', border: '1px solid #1a1a1a', outline: 'none' }}
                    onFocus={focus}
                    onBlur={blur}
                  />
                </div>
              ))}

              <label className="flex items-start gap-3 cursor-pointer">
                <input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} required
                  className="mt-0.5 h-4 w-4 shrink-0" style={{ accentColor: meta.accent }} />
                <span className="text-white/45 text-[11px] leading-relaxed">
                  I confirm I am <span className="text-white/70 font-semibold">18 years of age or older</span> and that Vytal will only be used by people aged 18 and over. I understand Vytal is a <span className="text-white/70 font-semibold">beta test version</span> and its AI-generated plans are <span className="text-white/70">not medical advice</span>. My members and I use it at our own risk and I take <span className="text-white/70">full responsibility for any damage or consequence to health or wellbeing</span>. I agree to the{' '}
                  <Link href="/terms" className="underline hover:text-white">Terms</Link> and{' '}
                  <Link href="/privacy" className="underline hover:text-white">Privacy Policy</Link>.
                </span>
              </label>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-4 rounded-xl font-bold text-black text-base flex items-center justify-center gap-3 mt-2"
                style={{ background: loading ? `${meta.accent}88` : `linear-gradient(135deg, ${meta.accent}, #22D3EE)` }}
              >
                {loading ? (<><LoadingSpinner size={20} />Please wait...</>) : (`Continue to payment — ${inr(selectedPlan?.priceInr || 0)}/mo →`)}
              </button>
              <p className="text-white/25 text-xs text-center">Billed monthly. Cancel anytime. Already have an account? <Link href="/login" className="text-white/50 hover:text-white">Sign in</Link></p>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function GetStartedPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-black" />}>
      <GetStartedInner />
    </Suspense>
  )
}

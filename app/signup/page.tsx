'use client'

import { Suspense, useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import LoadingSpinner from '@/components/ui/LoadingSpinner'
import BackToVytal from '@/components/auth/BackToVytal'
import { getPlan, paymentsEnabledFor } from '@/lib/billing/plans'

// Loads Razorpay Checkout once, on demand.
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

function SignupInner() {
  const router = useRouter()
  const params = useSearchParams()

  const tierParam = params.get('tier')
  const plan = (tierParam && getPlan(tierParam)?.audience === 'individual' ? getPlan(tierParam) : getPlan('individual_solo'))!
  const tier = plan.key

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [agreed, setAgreed] = useState(false)
  const [loading, setLoading] = useState(false)
  const [awaitingVerification, setAwaitingVerification] = useState(false)

  useEffect(() => {
    if (!paymentsEnabledFor('individual')) router.replace('/individuals')
  }, [router])

  const focus = (e: React.FocusEvent<HTMLInputElement>) => (e.target.style.borderColor = 'rgba(59,130,246,0.5)')
  const blur = (e: React.FocusEvent<HTMLInputElement>) => (e.target.style.borderColor = '#1a1a1a')

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password.length < 8) {
      toast.error('Password must be at least 8 characters.')
      return
    }
    if (!agreed) {
      toast.error('Please accept the beta & liability notice to continue.')
      return
    }
    setLoading(true)
    try {
      const res = await fetch('/api/signup-individual', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // After verifying, land on /upgrade to complete payment.
        body: JSON.stringify({ name, email, password, next: '/upgrade', agreedToPolicies: agreed }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || 'Could not create your account.')
        setLoading(false)
        return
      }

      // Email confirmation disabled → already signed in; go straight to payment.
      if (data.verified) {
        const supabase = createClient()
        const { error: signInErr } = await supabase.auth.signInWithPassword({ email, password })
        if (!signInErr) {
          await startCheckout()
          return
        }
      }

      // Otherwise they must verify their email before they can pay.
      setAwaitingVerification(true)
      setLoading(false)
    } catch {
      toast.error('An unexpected error occurred.')
      setLoading(false)
    }
  }

  const resendVerification = async () => {
    try {
      const supabase = createClient()
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: `${window.location.origin}/upgrade` },
      })
      if (error) { toast.error(error.message); return }
      toast.success('Verification email sent again — check your inbox.')
    } catch {
      toast.error('Could not resend. Please try again.')
    }
  }

  const startCheckout = async () => {
    const ok = await loadRazorpay()
    if (!ok) {
      toast.error('Could not load the payment window. Please try again.')
      setLoading(false)
      return
    }
    const res = await fetch('/api/razorpay/create-subscription', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ planKey: tier }),
    })
    const sub = await res.json()
    if (!res.ok || !sub.subscriptionId) {
      toast.error(sub.error || 'Could not start checkout.')
      setLoading(false)
      return
    }
    const rzp = new (window as any).Razorpay({
      key: sub.keyId,
      subscription_id: sub.subscriptionId,
      name: 'Vytal',
      description: `Vytal ${plan.label} — ${inr(plan.priceInr)}/month`,
      prefill: { name, email },
      theme: { color: '#3B82F6' },
      handler: () => {
        toast.success('Payment successful! Setting up your plan…')
        // This page only ever sells individual-audience plans (see `plan`
        // above), so the dedicated Individual onboarding is always correct
        // here — Phase 2.
        router.push('/individual/onboarding')
      },
      modal: {
        ondismiss: () => {
          setLoading(false)
          toast('Payment cancelled — you can complete it anytime to unlock your plan.')
        },
      },
    })
    rzp.open()
  }

  if (!paymentsEnabledFor('individual')) return <div className="min-h-screen bg-black" />

  return (
    <div className="min-h-screen flex" style={{ background: '#000' }}>
      <div className="absolute top-5 left-5 z-10">
        <BackToVytal />
      </div>

      <div className="hidden lg:flex flex-1 relative items-center justify-center overflow-hidden">
        <div
          className="absolute inset-0"
          style={{ background: 'radial-gradient(ellipse at center, rgba(59,130,246,0.06) 0%, transparent 70%)' }}
        />
        <div className="relative z-10 text-center px-12">
          <div
            className="font-syne font-black text-5xl mb-4"
            style={{
              background: 'linear-gradient(135deg, #93C5FD, #22D3EE)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            Vytal
          </div>
          <p className="text-white/40 text-lg max-w-xs mx-auto leading-relaxed">
            Your own AI coach. A personalised plan from your body's real numbers — in 30 seconds.
          </p>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center px-6 py-12" style={{ borderLeft: '1px solid #1a1a1a' }}>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="w-full max-w-sm"
        >
          <div className="lg:hidden mb-8">
            <div
              className="font-syne font-black text-3xl mb-2"
              style={{
                background: 'linear-gradient(135deg, #93C5FD, #22D3EE)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              Vytal
            </div>
          </div>

          {awaitingVerification ? (
            <div>
              <h1 className="font-syne font-black text-3xl text-white mb-3">Check your email</h1>
              <p className="text-white/50 leading-relaxed mb-2">
                We’ve sent a verification link to <span className="text-white font-semibold">{email}</span>.
              </p>
              <p className="text-white/40 leading-relaxed mb-8">
                Confirm your account and you’ll be brought back to complete your {plan.label} payment. Nothing is charged until you do.
              </p>
              <button type="button" onClick={resendVerification}
                className="w-full py-3.5 rounded-xl font-semibold text-white text-sm transition-all"
                style={{ background: '#111', border: '1px solid #1a1a1a' }}>
                Resend verification email
              </button>
              <p className="text-white/30 text-xs text-center mt-6">
                Already verified?{' '}
                <Link href="/login" className="text-white/60 hover:text-white transition-colors">Sign in</Link>
              </p>
            </div>
          ) : (
          <>
          <div className="mb-6 inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold"
            style={{ background: 'rgba(59,130,246,0.12)', border: '1px solid rgba(59,130,246,0.35)', color: '#60A5FA' }}>
            {plan.label} plan · {inr(plan.priceInr)}/mo
          </div>
          <h1 className="font-syne font-black text-3xl text-white mb-2">Start your plan</h1>
          <p className="text-white/40 mb-8">Create your account, then complete payment. Cancel anytime.</p>

          <form onSubmit={handleSignup} className="space-y-5">
            <div>
              <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Name</label>
              <input type="text" value={name} onChange={e => setName(e.target.value)} required placeholder="Your name"
                className="w-full px-4 py-3.5 rounded-xl text-white text-sm transition-all duration-200"
                style={{ background: '#111', border: '1px solid #1a1a1a', outline: 'none' }} onFocus={focus} onBlur={blur} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Email</label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} required placeholder="you@email.com"
                className="w-full px-4 py-3.5 rounded-xl text-white text-sm transition-all duration-200"
                style={{ background: '#111', border: '1px solid #1a1a1a', outline: 'none' }} onFocus={focus} onBlur={blur} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Password</label>
              <input type="password" value={password} onChange={e => setPassword(e.target.value)} required placeholder="At least 8 characters"
                className="w-full px-4 py-3.5 rounded-xl text-white text-sm transition-all duration-200"
                style={{ background: '#111', border: '1px solid #1a1a1a', outline: 'none' }} onFocus={focus} onBlur={blur} />
            </div>

            <label className="flex items-start gap-3 cursor-pointer pt-1">
              <input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} required
                className="mt-0.5 h-4 w-4 shrink-0" style={{ accentColor: '#3B82F6' }} />
              <span className="text-white/45 text-[11px] leading-relaxed">
                I confirm I am <span className="text-white/70 font-semibold">18 years of age or older</span>. I understand Vytal is a <span className="text-white/70 font-semibold">beta test version</span> and its AI-generated plans are <span className="text-white/70">not medical advice</span>. I use it entirely at my own risk and take <span className="text-white/70">full responsibility for any damage or consequence to my health or wellbeing</span>. I agree to the{' '}
                <Link href="/terms" className="underline hover:text-white">Terms</Link> and{' '}
                <Link href="/privacy" className="underline hover:text-white">Privacy Policy</Link>.
              </span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 rounded-xl font-bold text-black text-base transition-all duration-300 flex items-center justify-center gap-3 mt-2"
              style={{
                background: loading ? 'rgba(59,130,246,0.5)' : 'linear-gradient(135deg, #3B82F6, #22D3EE)',
                boxShadow: loading ? 'none' : '0 0 30px rgba(59,130,246,0.3)',
              }}
            >
              {loading ? (<><LoadingSpinner size={20} />Please wait...</>) : (`Continue to payment — ${inr(plan.priceInr)}/mo →`)}
            </button>
          </form>

          <p className="text-white/30 text-xs text-center mt-6">
            Already have an account?{' '}
            <Link href="/login" className="text-white/60 hover:text-white transition-colors">Sign in</Link>
          </p>
          </>
          )}
        </motion.div>
      </div>
    </div>
  )
}

export default function SignupPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-black" />}>
      <SignupInner />
    </Suspense>
  )
}

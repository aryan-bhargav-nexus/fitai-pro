'use client'

import { Suspense, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import LoadingSpinner from '@/components/ui/LoadingSpinner'
import BackToVytal from '@/components/auth/BackToVytal'
import { INDIVIDUAL_COLORS } from '@/components/individual/palette'
import { INDIVIDUAL_TIER_STORAGE_KEY } from '@/lib/individual/tierSelection'

// Vytal Individual's dedicated signup.
//
// Phase 2 — SUPERSEDES the old "starts every account on the free tier,
// upgrade later inside the product" philosophy (Phase 0.1 Section 4): the
// account created here is intentionally NOT yet entitled to anything
// (Part "AUTH CASE" — account existing != paid entitlement existing). The
// very next stop is /upgrade, before onboarding, before the app — never a
// free access window granted at the door.
//
// Calls the existing `/api/signup-individual` route (already the backend for
// the pre-existing, deliberately-still-free `/try` flow — see that route's
// `accessSource` handling) rather than duplicating account-creation logic —
// this page changes the product surface, not the auth backend.
function IndividualSignupInner() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [agreed, setAgreed] = useState(false)
  const [loading, setLoading] = useState(false)
  const [awaitingVerification, setAwaitingVerification] = useState(false)
  // Phase 6.6 Part 4/22 — this email already belongs to a Vytal identity
  // (e.g. an existing Gym member). Distinguished from every other error:
  // the fix is "sign in," never "use a different email."
  const [accountExists, setAccountExists] = useState(false)

  // Launch phase — PLAN SELECTION PERSISTENCE. `?tier=` only ever
  // pre-selects a tier later at /upgrade (UI convenience) — account
  // creation itself never grants a tier or entitlement (that stays a
  // separate, later step). Stored client-side only; the server always
  // re-resolves tier/price from lib/billing/plans.ts regardless.
  useEffect(() => {
    const tier = searchParams.get('tier')
    if (tier) {
      try { window.sessionStorage.setItem(INDIVIDUAL_TIER_STORAGE_KEY, tier) } catch {}
    }
  }, [searchParams])

  const focus = (e: React.FocusEvent<HTMLInputElement>) => (e.target.style.borderColor = `${INDIVIDUAL_COLORS.blue}80`)
  const blur = (e: React.FocusEvent<HTMLInputElement>) => (e.target.style.borderColor = INDIVIDUAL_COLORS.cardBorder)

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password.length < 8) {
      toast.error('Password must be at least 8 characters.')
      return
    }
    if (!agreed) {
      toast.error('Please accept the terms to continue.')
      return
    }
    setLoading(true)
    try {
      // Phase 2 Part 7 — pay-first funnel: AUTH -> PAYMENT -> onboarding.
      // Account creation itself stays free (Part "AUTH CASE" — an account
      // existing is not the same as a paid entitlement existing), but the
      // next stop is now /upgrade, never straight into onboarding/the app.
      const res = await fetch('/api/signup-individual', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, next: '/upgrade', agreedToPolicies: true, accessSource: 'individual_signup' }),
      })
      const data = await res.json()
      if (!res.ok) {
        if (data.code === 'ACCOUNT_EXISTS') {
          setAccountExists(true)
          setLoading(false)
          return
        }
        toast.error(data.error || 'Could not create your account.')
        setLoading(false)
        return
      }

      if (data.verified) {
        const supabase = createClient()
        const { error: signInErr } = await supabase.auth.signInWithPassword({ email, password })
        if (!signInErr) {
          toast.success('Account created — choose your plan to activate Vytal Individual.')
          router.push('/upgrade')
          return
        }
      }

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

  return (
    <div className="min-h-screen flex" style={{ background: INDIVIDUAL_COLORS.bg }}>
      <div className="absolute top-5 left-5 z-10">
        <BackToVytal />
      </div>

      <div className="hidden lg:flex flex-1 relative items-center justify-center overflow-hidden">
        <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at center, rgb(var(--color-success) / 0.07) 0%, transparent 70%)' }} />
        <div className="relative z-10 text-center px-12">
          <div
            className="font-syne font-black text-5xl mb-4"
            style={{ background: INDIVIDUAL_COLORS.gradient, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}
          >
            Vytal Individual
          </div>
          <p className="text-white/40 text-lg max-w-xs mx-auto leading-relaxed">
            Guidance that gets sharper the more it knows about you. Choose your plan right after you sign up.
          </p>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center px-6 py-12" style={{ borderLeft: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="w-full max-w-sm">
          <div
            className="mb-6 inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold"
            style={{ background: 'rgb(var(--color-success) / 0.1)', border: '1px solid rgb(var(--color-success) / 0.3)', color: INDIVIDUAL_COLORS.emerald }}
          >
            10 bonus days on your first month
          </div>

          {accountExists ? (
            <div>
              <h1 className="font-syne font-black text-3xl text-white mb-3">You already have a Vytal account</h1>
              <p className="text-white/50 leading-relaxed mb-8">
                <span className="text-white font-semibold">{email}</span> is already signed up with Vytal. Sign in
                and we&rsquo;ll add Vytal Individual to that same account — no new account, no second password.
              </p>
              <Link
                href={`/individual/login?link=1`}
                className="block text-center w-full py-3.5 rounded-xl font-semibold text-black text-sm transition-all"
                style={{ background: INDIVIDUAL_COLORS.gradient }}
              >
                Sign in to add Vytal Individual
              </Link>
              <button
                type="button"
                onClick={() => setAccountExists(false)}
                className="w-full py-3 text-white/40 hover:text-white/70 text-xs mt-4 transition-colors"
              >
                ← Use a different email instead
              </button>
            </div>
          ) : awaitingVerification ? (
            <div>
              <h1 className="font-syne font-black text-3xl text-white mb-3">Check your email</h1>
              <p className="text-white/50 leading-relaxed mb-2">
                We&rsquo;ve sent a verification link to <span className="text-white font-semibold">{email}</span>.
              </p>
              <p className="text-white/40 leading-relaxed mb-8">
                Click it to confirm your account and start your onboarding.
              </p>
              <button
                type="button"
                onClick={resendVerification}
                className="w-full py-3.5 rounded-xl font-semibold text-white text-sm transition-all"
                style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}
              >
                Resend verification email
              </button>
              <p className="text-white/30 text-xs text-center mt-6">
                Already verified?{' '}
                <Link href="/individual/login" className="text-white/60 hover:text-white transition-colors">Sign in</Link>
              </p>
            </div>
          ) : (
            <>
              <h1 className="font-syne font-black text-3xl text-white mb-2">Create your account</h1>
              <p className="text-white/40 mb-8">Your personal fitness intelligence, standalone from day one.</p>

              <form onSubmit={handleSignup} className="space-y-5">
                <div>
                  <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Name</label>
                  <input
                    type="text" value={name} onChange={e => setName(e.target.value)} required placeholder="Your name"
                    className="w-full px-4 py-3.5 rounded-xl text-white text-sm transition-all duration-200"
                    style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}`, outline: 'none' }}
                    onFocus={focus} onBlur={blur}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Email</label>
                  <input
                    type="email" value={email} onChange={e => setEmail(e.target.value)} required placeholder="you@email.com"
                    className="w-full px-4 py-3.5 rounded-xl text-white text-sm transition-all duration-200"
                    style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}`, outline: 'none' }}
                    onFocus={focus} onBlur={blur}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Create a password</label>
                  <input
                    type="password" value={password} onChange={e => setPassword(e.target.value)} required placeholder="At least 8 characters"
                    className="w-full px-4 py-3.5 rounded-xl text-white text-sm transition-all duration-200"
                    style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}`, outline: 'none' }}
                    onFocus={focus} onBlur={blur}
                  />
                </div>

                <label className="flex items-start gap-3 cursor-pointer pt-1">
                  <input
                    type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} required
                    className="mt-0.5 h-4 w-4 shrink-0" style={{ accentColor: INDIVIDUAL_COLORS.blue }}
                  />
                  <span className="text-white/45 text-[11px] leading-relaxed">
                    I confirm I am <span className="text-white/70 font-semibold">18 years of age or older</span>. I understand Vytal Individual&rsquo;s{' '}
                    <span className="text-white/70 font-semibold">AI-generated guidance is not medical advice</span>. I agree to the{' '}
                    <Link href="/terms" className="underline hover:text-white">Terms</Link> and{' '}
                    <Link href="/privacy" className="underline hover:text-white">Privacy Policy</Link>.
                  </span>
                </label>

                <button
                  type="submit" disabled={loading}
                  className="w-full py-4 rounded-xl font-bold text-black text-base transition-all duration-300 flex items-center justify-center gap-3 mt-2"
                  style={{ background: loading ? 'rgb(var(--color-success) / 0.4)' : INDIVIDUAL_COLORS.gradient, boxShadow: loading ? 'none' : '0 0 30px rgba(16,185,129,0.25)' }}
                >
                  {loading ? (<><LoadingSpinner size={20} />Please wait...</>) : ('Create my account →')}
                </button>
              </form>

              <p className="text-white/30 text-xs text-center mt-6">
                Already have an account?{' '}
                <Link href="/individual/login" className="text-white/60 hover:text-white transition-colors">Sign in</Link>
              </p>
            </>
          )}
        </motion.div>
      </div>
    </div>
  )
}

export default function IndividualSignupPage() {
  return (
    <Suspense fallback={<div className="min-h-screen" style={{ background: INDIVIDUAL_COLORS.bg }} />}>
      <IndividualSignupInner />
    </Suspense>
  )
}

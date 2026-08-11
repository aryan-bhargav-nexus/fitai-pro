'use client'

import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import LoadingSpinner from '@/components/ui/LoadingSpinner'
import BackToVytal from '@/components/auth/BackToVytal'
import { INDIVIDUAL_COLORS } from '@/components/individual/palette'
import { resolveHomeForContexts } from '@/lib/product-context'
import { identifyUser, trackLogin } from '@/lib/analytics/client'

// Vytal Individual's own login — dedicated product context, copy, and
// post-auth destination. Reuses the same Supabase auth backend as the Gym
// product (Identity is shared, per Phase 0.1 Section 1 — one continuous
// identity across products); nothing about the credential system is
// duplicated here, only the surrounding product experience.
//
// Phase 6.6 Part 4/22: a `?link=1` query param marks arrival from the
// "this email already has an account — sign in to add Vytal Individual"
// prompt (see app/individual/signup/page.tsx). After a successful sign-in
// with that flag set, this page calls /api/individual/add-context BEFORE
// routing anywhere — turning "wrong door" into "add a second door,"
// instead of just bouncing the person to their existing Gym account as
// this page used to do unconditionally.
function IndividualLoginInner() {
  const router = useRouter()
  const params = useSearchParams()
  const linking = params.get('link') === '1'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  const focus = (e: React.FocusEvent<HTMLInputElement>) => (e.target.style.borderColor = `${INDIVIDUAL_COLORS.blue}80`)
  const blur = (e: React.FocusEvent<HTMLInputElement>) => (e.target.style.borderColor = INDIVIDUAL_COLORS.cardBorder)

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const supabase = createClient()
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })

      if (error) {
        if (/confirm|not confirmed|verify/i.test(error.message)) {
          await supabase.auth.resend({
            type: 'signup',
            email,
            options: { emailRedirectTo: `${window.location.origin}/onboard` },
          })
          toast.error('Please verify your email first — we’ve sent you a new link.')
        } else {
          toast.error(error.message)
        }
        setLoading(false)
        return
      }

      if (!data.user) {
        toast.error('Login failed. Please try again.')
        setLoading(false)
        return
      }

      if (linking) {
        // Adding Vytal Individual to an existing (e.g. Gym-member) identity
        // — server-authoritative: the route re-resolves the session itself,
        // this call carries no client-asserted identity or product claim.
        const addRes = await fetch('/api/individual/add-context', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ agreedToPolicies: true }),
        })
        const addData = await addRes.json().catch(() => ({}))
        if (addRes.ok) {
          toast.success('Vytal Individual added to your account.')
          router.push('/individual/onboarding')
          return
        }
        toast.error(addData.error || 'Could not add Vytal Individual right now.')
        setLoading(false)
        return
      }

      const { data: contexts, error: contextsError } = await supabase.rpc('get_my_profile_contexts')
      if (contextsError || !contexts) {
        toast.error('Could not load your account. Contact support.')
        setLoading(false)
        return
      }

      const routing = resolveHomeForContexts(contexts)
      if (routing.type === 'none') {
        toast.error('Could not load your account. Contact support.')
        setLoading(false)
        return
      }

      const primaryContext = contexts[0]
      identifyUser(data.user.id, {
        gym_id: primaryContext?.gym_id ?? undefined,
        audience: primaryContext?.audience,
        role: primaryContext?.role,
        environment: process.env.NODE_ENV,
      })
      trackLogin({ audience: primaryContext?.audience, role: primaryContext?.role })

      if (routing.type === 'chooser' || routing.type === 'last_used') {
        // Multiple contexts and no unambiguous single destination — hand
        // off to the context chooser rather than guessing (Phase 6.6 Part 19).
        toast.success('Welcome back!')
        router.push('/choose-context')
        return
      }

      // Server-authoritative destination — never assume this is an
      // Individual account just because they arrived at this URL. A Gym
      // owner or trainer who lands here (e.g. an old bookmark) is routed to
      // their real product context instead of being shown Individual UI.
      if (routing.route === '/gym-dashboard' || routing.route === '/admin') {
        toast('This account belongs to Vytal for Gyms — taking you there.', { icon: 'ℹ️' })
      } else {
        toast.success('Welcome back!')
      }
      router.push(routing.route)
    } catch {
      toast.error('An unexpected error occurred.')
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex" style={{ background: INDIVIDUAL_COLORS.bg }}>
      <div className="absolute top-5 left-5 z-10">
        <BackToVytal />
      </div>

      <div className="hidden lg:flex flex-1 relative items-center justify-center overflow-hidden">
        <div
          className="absolute inset-0"
          style={{ background: 'radial-gradient(ellipse at center, rgb(var(--color-success) / 0.07) 0%, transparent 70%)' }}
        />
        <div className="relative z-10 text-center px-12">
          <div
            className="font-syne font-black text-6xl mb-5"
            style={{
              background: INDIVIDUAL_COLORS.gradient,
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              letterSpacing: '-0.02em',
            }}
          >
            Vytal Individual
          </div>
          <p className="text-white/40 text-lg max-w-xs mx-auto leading-relaxed">
            Your own body, continuously understood. Private, personal, and yours alone.
          </p>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center px-6 py-12" style={{ borderLeft: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="w-full max-w-sm">
          <div className="lg:hidden mb-8">
            <div
              className="font-syne font-black text-2xl mb-2"
              style={{ background: INDIVIDUAL_COLORS.gradient, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}
            >
              Vytal Individual
            </div>
          </div>

          <h1 className="font-syne font-black text-3xl text-white mb-2">Welcome back</h1>
          {linking ? (
            <p className="text-white/40 mb-10">Sign in with your existing Vytal account to add Vytal Individual to it.</p>
          ) : (
            <p className="text-white/40 mb-10">Sign in to continue your personal intelligence.</p>
          )}

          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Email</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                placeholder="you@email.com"
                className="w-full px-4 py-3.5 rounded-xl text-white text-sm transition-all duration-200"
                style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}`, outline: 'none' }}
                onFocus={focus}
                onBlur={blur}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Password</label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                placeholder="••••••••"
                className="w-full px-4 py-3.5 rounded-xl text-white text-sm transition-all duration-200"
                style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}`, outline: 'none' }}
                onFocus={focus}
                onBlur={blur}
              />
            </div>

            <div className="flex justify-end -mt-1">
              <Link href="/individual/forgot-password" className="text-xs text-white/40 hover:text-white transition-colors">
                Forgot password?
              </Link>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 rounded-xl font-bold text-black text-base transition-all duration-300 flex items-center justify-center gap-3 mt-2"
              style={{
                background: loading ? 'rgb(var(--color-success) / 0.4)' : INDIVIDUAL_COLORS.gradient,
                boxShadow: loading ? 'none' : '0 0 30px rgba(16,185,129,0.25)',
                cursor: loading ? 'not-allowed' : 'pointer',
              }}
            >
              {loading ? (<><LoadingSpinner size={20} />Signing in...</>) : ('Sign In →')}
            </button>
          </form>

          <p className="text-white/20 text-xs text-center mt-8">
            Here for your gym?{' '}
            <Link href="/login" className="text-white/40 hover:text-white/70 transition-colors">Sign in to Vytal for Gyms</Link>
          </p>
        </motion.div>
      </div>
    </div>
  )
}

export default function IndividualLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen" style={{ background: INDIVIDUAL_COLORS.bg }} />}>
      <IndividualLoginInner />
    </Suspense>
  )
}

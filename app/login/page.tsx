'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import dynamic from 'next/dynamic'
import toast from 'react-hot-toast'
import { createBrowserClient } from '@supabase/ssr'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import LoadingSpinner from '@/components/ui/LoadingSpinner'
import BackToVytal from '@/components/auth/BackToVytal'
import { resolveHomeForContexts } from '@/lib/product-context'

const LoginOrb = dynamic(() => import('@/components/login/LoginOrb'), { ssr: false })

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  // Legal consent — all three required on every sign-in, unchecked by default.
  const [agreePrivacy, setAgreePrivacy] = useState(false)
  const [agreeTerms, setAgreeTerms] = useState(false)
  const [agreeHealth, setAgreeHealth] = useState(false)
  const allAgreed = agreePrivacy && agreeTerms && agreeHealth

  // Surface a message if the user arrived from a failed/expired verification link.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('verifyError')) {
      toast.error('That verification link was invalid or has expired. Please sign in to get a new one.')
    }
  }, [])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!allAgreed) {
      toast.error('Please accept the Privacy Policy, Terms of Service and Health Disclaimer to continue.')
      return
    }
    setLoading(true)

    try {
      const supabase = createClient()
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })

      if (error) {
        // Unconfirmed email → guide them to verify and offer a fresh link.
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

      // Session 3, Part 5 — this is the Gym product's own login door, but a
      // signed-in identity may also own an Individual context (and vice
      // versa). Previously this queried only the is_primary=true row and
      // routed on it alone — a Gym member/trainer/owner whose Individual
      // context happened to be primary would be sent into Individual on
      // their own gym's login page. Resolves ALL contexts (same
      // get_my_profile_contexts RPC + resolveHomeForContexts pure routing
      // /individual/login already uses — one context-resolution
      // architecture, not two) and prefers this entry point's own product
      // ('gym') when there's no unambiguous single context or stored
      // last-used preference — never based on is_primary.
      const { data: contexts, error: contextsError } = await supabase.rpc('get_my_profile_contexts')
      if (contextsError || !contexts) {
        toast.error('Could not load your profile. Contact support.')
        setLoading(false)
        return
      }

      const routing = resolveHomeForContexts(contexts, undefined, 'gym')
      if (routing.type === 'none') {
        toast.error('Could not load your profile. Contact support.')
        setLoading(false)
        return
      }
      if (routing.type === 'chooser') {
        // No Gym context on this identity (and no unambiguous single/last-
        // used context either) — hand off to the context chooser rather
        // than guessing, same as /individual/login.
        toast.success('Welcome back!')
        router.push('/choose-context')
        return
      }

      // Server-authoritative destination — never assume this is a Gym
      // account just because they arrived at this URL.
      if (routing.route === '/individual/app' || routing.route === '/individual/onboarding') {
        toast('This account belongs to Vytal Individual — taking you there.', { icon: 'ℹ️' })
      } else {
        toast.success('Welcome back!')
      }
      router.push(routing.route)
    } catch {
      toast.error('An unexpected error occurred.')
      setLoading(false)
    }
  }

  const handleForgotPassword = async () => {
    if (!email) {
      toast.error('Enter your email above, then click Forgot password')
      return
    }
    try {
      // Use an implicit-flow client for the reset request so the emailed link
      // carries the recovery session in the URL fragment instead of a PKCE
      // `code`. PKCE needs a code_verifier saved in the requesting browser, so
      // it breaks when the link is opened elsewhere (e.g. Gmail's in-app
      // browser or a different device) — the usual cause of "link expired".
      const supabase = createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        { auth: { flowType: 'implicit' } }
      )
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      })
      if (error) {
        toast.error(error.message)
        return
      }
      toast.success('Password reset link sent — check your email.')
    } catch {
      toast.error('Could not send reset link. Please try again.')
    }
  }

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
        <LoginOrb />
        <div className="relative z-10 text-center px-12">
          <div
            className="font-syne font-black text-6xl mb-5"
            style={{
              background: 'linear-gradient(135deg, #93C5FD, #22D3EE)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              filter: 'drop-shadow(0 2px 14px rgba(0,0,0,0.75))',
              letterSpacing: '-0.02em',
            }}
          >
            Vytal
          </div>
          <p className="text-white/40 text-lg max-w-xs mx-auto leading-relaxed">
            AI-personalised training, nutrition and a 24/7 coach — from one scan
          </p>
        </div>
      </div>

      <div
        className="flex-1 flex items-center justify-center px-6 py-12"
        style={{ borderLeft: '1px solid #1a1a1a' }}
      >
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
                background: 'linear-gradient(135deg, #3B82F6, #22D3EE)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              Vytal
            </div>
          </div>

          <h1 className="font-syne font-black text-3xl text-white mb-2">Welcome back</h1>
          <p className="text-white/40 mb-10">Sign in to your account to continue</p>

          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                placeholder="you@email.com"
                className="w-full px-4 py-3.5 rounded-xl text-white text-sm transition-all duration-200"
                style={{
                  background: '#111',
                  border: '1px solid #1a1a1a',
                  outline: 'none',
                }}
                onFocus={e => (e.target.style.borderColor = 'rgba(59,130,246,0.5)')}
                onBlur={e => (e.target.style.borderColor = '#1a1a1a')}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                placeholder="••••••••"
                className="w-full px-4 py-3.5 rounded-xl text-white text-sm transition-all duration-200"
                style={{
                  background: '#111',
                  border: '1px solid #1a1a1a',
                  outline: 'none',
                }}
                onFocus={e => (e.target.style.borderColor = 'rgba(59,130,246,0.5)')}
                onBlur={e => (e.target.style.borderColor = '#1a1a1a')}
              />
            </div>

            <div className="flex justify-end -mt-1">
              <button
                type="button"
                onClick={handleForgotPassword}
                className="text-xs text-white/40 hover:text-white transition-colors"
              >
                Forgot password?
              </button>
            </div>

            <div className="space-y-2.5 pt-1">
              {[
                { key: 'privacy', label: 'Privacy Policy', href: '/legal/privacy-policy.pdf', checked: agreePrivacy, set: setAgreePrivacy },
                { key: 'terms', label: 'Terms of Service', href: '/legal/terms-of-service.pdf', checked: agreeTerms, set: setAgreeTerms },
                { key: 'health', label: 'Health Disclaimer', href: '/legal/health-disclaimer.pdf', checked: agreeHealth, set: setAgreeHealth },
              ].map(item => (
                <label key={item.key} className="flex items-start gap-3 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={e => item.set(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-blue-500 cursor-pointer"
                  />
                  <span className="text-xs text-white/50 leading-relaxed">
                    I have read and agree to the{' '}
                    <a
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={e => e.stopPropagation()}
                      className="text-blue-400 hover:text-blue-300 underline underline-offset-2"
                    >
                      {item.label}
                    </a>
                    .
                  </span>
                </label>
              ))}
            </div>

            <button
              type="submit"
              disabled={loading || !allAgreed}
              title={!allAgreed ? 'Please accept all three policies to continue' : undefined}
              className="w-full py-4 rounded-xl font-bold text-black text-base transition-all duration-300 flex items-center justify-center gap-3 mt-2"
              style={{
                background: (loading || !allAgreed) ? 'rgba(59,130,246,0.4)' : 'linear-gradient(135deg, #3B82F6, #22D3EE)',
                boxShadow: (loading || !allAgreed) ? 'none' : '0 0 30px rgba(59,130,246,0.3)',
                cursor: (loading || !allAgreed) ? 'not-allowed' : 'pointer',
              }}
              onMouseEnter={e => { if (!loading && allAgreed) e.currentTarget.style.boxShadow = '0 0 50px rgba(59,130,246,0.6)' }}
              onMouseLeave={e => { if (!loading && allAgreed) e.currentTarget.style.boxShadow = '0 0 30px rgba(59,130,246,0.3)' }}
            >
              {loading ? (
                <>
                  <LoadingSpinner size={20} />
                  Signing in...
                </>
              ) : (
                'Sign In →'
              )}
            </button>
          </form>

          <p className="text-white/20 text-xs text-center mt-8">
            Gym or trainer member? Contact your gym owner to get added.
          </p>
          <p className="text-white/20 text-xs text-center mt-2">
            Signing in for yourself?{' '}
            <Link href="/individual/signup" className="text-white/40 hover:text-white/70 transition-colors">
              Create a Vytal Individual account
            </Link>
          </p>
        </motion.div>
      </div>
    </div>
  )
}

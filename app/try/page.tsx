'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import LoadingSpinner from '@/components/ui/LoadingSpinner'
import BackToVytal from '@/components/auth/BackToVytal'

// Free "try now" signup — no payment. Creates a free account (plan_tier 'free')
// and drops the user into onboarding for their one free 3-day preview scan.
export default function TryFreePage() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [agreed, setAgreed] = useState(false)
  const [loading, setLoading] = useState(false)
  const [awaitingVerification, setAwaitingVerification] = useState(false)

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
        body: JSON.stringify({ name, email, password, next: '/individual/onboarding' }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || 'Could not create your account.')
        setLoading(false)
        return
      }

      // Email confirmation is disabled → a session already exists; go straight in.
      if (data.verified) {
        const supabase = createClient()
        const { error: signInErr } = await supabase.auth.signInWithPassword({ email, password })
        if (!signInErr) {
          toast.success('Welcome to Vytal! Let’s build your free preview.')
          router.push('/individual/onboarding')
          return
        }
      }

      // Otherwise, they need to verify their email before signing in.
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
        options: { emailRedirectTo: `${window.location.origin}/individual/onboarding` },
      })
      if (error) { toast.error(error.message); return }
      toast.success('Verification email sent again — check your inbox.')
    } catch {
      toast.error('Could not resend. Please try again.')
    }
  }

  return (
    <div className="min-h-screen flex" style={{ background: '#000' }}>
      <div className="absolute top-5 left-5 z-10">
        <BackToVytal />
      </div>

      <div className="hidden lg:flex flex-1 relative items-center justify-center overflow-hidden">
        <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at center, rgba(59,130,246,0.06) 0%, transparent 70%)' }} />
        <div className="relative z-10 text-center px-12">
          <div className="font-syne font-black text-5xl mb-4"
            style={{ background: 'linear-gradient(135deg, #93C5FD, #22D3EE)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            Vytal
          </div>
          <p className="text-white/40 text-lg max-w-xs mx-auto leading-relaxed">
            Your first scan is on us. See a 3-day taster of your AI plan — free, no card needed.
          </p>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center px-6 py-12" style={{ borderLeft: '1px solid #1a1a1a' }}>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="w-full max-w-sm">
          <div className="mb-6 inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold"
            style={{ background: 'rgba(34,197,94,0.12)', border: '1px solid rgba(34,197,94,0.35)', color: '#4ADE80' }}>
            Free · no card needed
          </div>
          {awaitingVerification ? (
            <div>
              <h1 className="font-syne font-black text-3xl text-white mb-3">Check your email</h1>
              <p className="text-white/50 leading-relaxed mb-2">
                We’ve sent a verification link to <span className="text-white font-semibold">{email}</span>.
              </p>
              <p className="text-white/40 leading-relaxed mb-8">
                Click it to confirm your account, and you’ll be taken straight to your free preview. The link expires in a little while, so verify soon.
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
          <h1 className="font-syne font-black text-3xl text-white mb-2">Try Vytal free</h1>
          <p className="text-white/40 mb-8">Create your account and get a free 3-day preview of your personalised plan.</p>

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
              <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Create a password</label>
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

            <button type="submit" disabled={loading}
              className="w-full py-4 rounded-xl font-bold text-black text-base transition-all duration-300 flex items-center justify-center gap-3 mt-2"
              style={{ background: loading ? 'rgba(59,130,246,0.5)' : 'linear-gradient(135deg, #3B82F6, #22D3EE)', boxShadow: loading ? 'none' : '0 0 30px rgba(59,130,246,0.3)' }}>
              {loading ? (<><LoadingSpinner size={20} />Please wait...</>) : ('Start my free preview →')}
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

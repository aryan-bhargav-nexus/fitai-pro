'use client'

import { useState } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { createBrowserClient } from '@supabase/ssr'
import LoadingSpinner from '@/components/ui/LoadingSpinner'
import BackToVytal from '@/components/auth/BackToVytal'
import { INDIVIDUAL_COLORS } from '@/components/individual/palette'

// Dedicated Individual forgot-password screen (Phase 1 Part 3). Reuses the
// exact same reset mechanism as the Gym product's inline flow — an
// implicit-flow Supabase client, so the emailed link carries the recovery
// session in the URL fragment and survives being opened in a different
// browser/device than the one that requested it. `?ctx=individual` on the
// redirect tells the shared /reset-password screen to keep Individual
// branding and land back at /individual/login afterward.
export default function IndividualForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const supabase = createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        { auth: { flowType: 'implicit' } }
      )
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password?ctx=individual`,
      })
      if (error) {
        toast.error(error.message)
        setLoading(false)
        return
      }
      setSent(true)
    } catch {
      toast.error('Could not send reset link. Please try again.')
    }
    setLoading(false)
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-6 relative" style={{ background: INDIVIDUAL_COLORS.bg }}>
      <div className="absolute top-5 left-5">
        <BackToVytal />
      </div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="w-full max-w-sm">
        <div
          className="font-syne font-black text-2xl mb-8 text-center"
          style={{ background: INDIVIDUAL_COLORS.gradient, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}
        >
          Vytal Individual
        </div>

        {sent ? (
          <div className="text-center">
            <h1 className="font-syne font-bold text-2xl text-white mb-3">Check your email</h1>
            <p className="text-white/40 text-sm mb-8 leading-relaxed">
              If an account exists for <span className="text-white/70">{email}</span>, a password reset link is on its way.
            </p>
            <Link
              href="/individual/login"
              className="inline-block px-6 py-3 rounded-xl font-bold text-black text-sm"
              style={{ background: INDIVIDUAL_COLORS.gradient }}
            >
              Back to sign in
            </Link>
          </div>
        ) : (
          <>
            <h1 className="font-syne font-black text-3xl text-white mb-2 text-center">Reset your password</h1>
            <p className="text-white/40 mb-8 text-sm text-center">Enter your email and we&rsquo;ll send you a reset link.</p>
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                  placeholder="you@email.com"
                  className="w-full px-4 py-3.5 rounded-xl text-white text-sm"
                  style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}`, outline: 'none' }}
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-4 rounded-xl font-bold text-black text-base flex items-center justify-center gap-3"
                style={{ background: loading ? 'rgba(16,185,129,0.4)' : INDIVIDUAL_COLORS.gradient }}
              >
                {loading ? (<><LoadingSpinner size={20} /> Sending...</>) : 'Send reset link →'}
              </button>
            </form>
            <p className="text-white/30 text-xs text-center mt-8">
              Remembered it?{' '}
              <Link href="/individual/login" className="text-white/60 hover:text-white transition-colors">Sign in</Link>
            </p>
          </>
        )}
      </motion.div>
    </div>
  )
}

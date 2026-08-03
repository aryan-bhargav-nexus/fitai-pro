'use client'

import { Suspense, useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import type { EmailOtpType } from '@supabase/supabase-js'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import LoadingSpinner from '@/components/ui/LoadingSpinner'
import BackToVytal from '@/components/auth/BackToVytal'
import { INDIVIDUAL_COLORS } from '@/components/individual/palette'

// Shared token-exchange logic (PKCE / OTP token_hash / implicit-hash) stays a
// single implementation for both products, per Phase 1's "do not duplicate
// backend auth" guidance — only the surrounding chrome and the post-reset
// destination are product-aware, driven by ?ctx=individual on the emailed
// link (set by app/individual/forgot-password/page.tsx).
function ResetPasswordInner() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const isIndividual = searchParams.get('ctx') === 'individual'
  const backHref = isIndividual ? '/individual/login' : '/login'
  const brand = isIndividual ? 'Vytal Individual' : 'Vytal'
  const gradient = isIndividual ? INDIVIDUAL_COLORS.gradient : 'linear-gradient(135deg, #3B82F6, #22D3EE)'
  const bg = isIndividual ? INDIVIDUAL_COLORS.bg : 'rgb(var(--color-background))'
  const cardStyle = isIndividual
    ? { background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}`, outline: 'none' }
    : { background: 'rgb(var(--color-card))', border: '1px solid rgb(var(--color-border))', outline: 'none' }

  const [status, setStatus] = useState<'checking' | 'ready' | 'error'>('checking')
  const [errorMsg, setErrorMsg] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [saving, setSaving] = useState(false)
  const ran = useRef(false)

  useEffect(() => {
    // Guard: the recovery token is single-use, so never process it twice
    // (React strict-mode / re-renders would otherwise burn the token).
    if (ran.current) return
    ran.current = true

    const supabase = createClient()
    const expired = 'This reset link is invalid or has expired. Please request a new one.'

    ;(async () => {
      try {
        const url = new URL(window.location.href)
        // Supabase may deliver the recovery grant in several shapes depending on
        // project flow/email-template. Handle all of them:
        const hash = new URLSearchParams(url.hash.replace(/^#/, ''))
        const errDesc = url.searchParams.get('error_description') || hash.get('error_description')
        if (errDesc) { setErrorMsg(errDesc); setStatus('error'); return }

        const code = url.searchParams.get('code')
        const tokenHash = url.searchParams.get('token_hash')
        const type = (url.searchParams.get('type') as EmailOtpType | null) || 'recovery'
        const accessToken = hash.get('access_token')
        const refreshToken = hash.get('refresh_token')

        if (code) {
          // PKCE flow
          const { error } = await supabase.auth.exchangeCodeForSession(code)
          if (error) { setErrorMsg(expired); setStatus('error'); return }
        } else if (tokenHash) {
          // OTP / token_hash flow (most email-scanner resilient)
          const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash })
          if (error) { setErrorMsg(expired); setStatus('error'); return }
        } else if (accessToken && refreshToken) {
          // Implicit flow — tokens arrive in the URL hash
          const { error } = await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken })
          if (error) { setErrorMsg(expired); setStatus('error'); return }
        }

        const { data: { session } } = await supabase.auth.getSession()
        if (!session) { setErrorMsg(expired); setStatus('error'); return }
        setStatus('ready')
      } catch {
        setErrorMsg('Something went wrong opening this link. Please request a new one.')
        setStatus('error')
      }
    })()
  }, [])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password.length < 6) {
      toast.error('Password must be at least 6 characters')
      return
    }
    if (password !== confirm) {
      toast.error('Passwords do not match')
      return
    }
    setSaving(true)
    const supabase = createClient()
    const { error } = await supabase.auth.updateUser({ password })
    if (error) {
      toast.error(error.message)
      setSaving(false)
      return
    }
    toast.success('Password updated — please sign in.')
    await supabase.auth.signOut()
    router.push(backHref)
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-6 relative" style={{ background: bg }}>
      <div className="absolute top-5 left-5">
        <BackToVytal />
      </div>
      <div className="w-full max-w-sm">
        <div
          className="font-syne font-black text-3xl mb-8 text-center"
          style={{ background: gradient, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}
        >
          {brand}
        </div>

        {status === 'checking' && (
          <div className="flex items-center justify-center gap-3 text-white/50 text-sm">
            <LoadingSpinner size={20} /> Verifying your link...
          </div>
        )}

        {status === 'error' && (
          <div className="text-center">
            <h1 className="font-syne font-bold text-2xl text-white mb-3">Link expired</h1>
            <p className="text-white/40 text-sm mb-6">{errorMsg}</p>
            <a
              href={backHref}
              className="inline-block px-6 py-3 rounded-xl font-bold text-black text-sm"
              style={{ background: gradient }}
            >
              Back to sign in
            </a>
          </div>
        )}

        {status === 'ready' && (
          <>
            <h1 className="font-syne font-black text-3xl text-white mb-2">Set a new password</h1>
            <p className="text-white/40 mb-8 text-sm">Choose a password for your account.</p>
            <form onSubmit={handleSave} className="space-y-5">
              <div>
                <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">New password</label>
                <input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  placeholder="••••••••"
                  className="w-full px-4 py-3.5 rounded-xl text-white text-sm"
                  style={cardStyle}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Confirm password</label>
                <input
                  type="password"
                  value={confirm}
                  onChange={e => setConfirm(e.target.value)}
                  required
                  placeholder="••••••••"
                  className="w-full px-4 py-3.5 rounded-xl text-white text-sm"
                  style={cardStyle}
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="w-full py-4 rounded-xl font-bold text-black text-base flex items-center justify-center gap-3"
                style={{ background: saving ? 'rgb(var(--color-accent) / 0.5)' : gradient }}
              >
                {saving ? (<><LoadingSpinner size={20} /> Saving...</>) : 'Update password →'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  )
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <ResetPasswordInner />
    </Suspense>
  )
}

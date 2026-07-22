'use client'

import { Suspense, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import LoadingSpinner from '@/components/ui/LoadingSpinner'

function AcceptPoliciesInner() {
  const router = useRouter()
  const params = useSearchParams()
  const supabase = createClient()

  const [checking, setChecking] = useState(true)
  const [agreed, setAgreed] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    ;(async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/login'); return }
      setChecking(false)
    })()
  }, [router]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!agreed) { toast.error('Please confirm the notice below to continue.'); return }
    setSubmitting(true)
    // A request that never resolves (dropped connection, a stalled edge/
    // middleware round trip, etc.) must not leave the button stuck on
    // "Saving..." forever — abort it and let the user retry.
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 15000)
    try {
      // The route authenticates via the session cookie (lib/supabase/server's
      // createClient()), same as every other route in this app — no bearer
      // token needed, so there's no reason to await getSession() first just
      // to build an Authorization header nothing on the server reads.
      const res = await fetch('/api/accept-policies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmedAdult: true, agreedToPolicies: true }),
        signal: controller.signal,
      })
      const data = await res.json()
      if (!res.ok) { toast.error(data.error || 'Could not save your acceptance.'); setSubmitting(false); return }
      const next = params.get('next')
      // replace, not push: this interstitial shouldn't leave a back-button
      // entry now that consent is recorded — going back to it would just
      // re-render the same "Continue" form for no reason.
      router.replace(next && next.startsWith('/') ? next : '/')
    } catch (err) {
      const timedOut = err instanceof DOMException && err.name === 'AbortError'
      toast.error(timedOut ? 'This is taking too long. Please try again.' : 'Network error. Please try again.')
      setSubmitting(false)
    } finally {
      clearTimeout(timeout)
    }
  }

  if (checking) return <div className="min-h-screen" style={{ background: '#000' }} />

  return (
    <div className="min-h-screen flex items-center justify-center px-6 py-12" style={{ background: '#000' }}>
      <div className="w-full max-w-md">
        <Link href="/" className="font-syne font-black text-2xl" style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Vytal</Link>

        <h1 className="font-syne font-black text-3xl text-white mt-8 mb-2">Before you continue</h1>
        <p className="text-white/40 mb-8">Vytal has updated how it discloses its data practices. Please review and confirm to keep using your account.</p>

        <form onSubmit={handleSubmit} className="space-y-5">
          <label className="flex items-start gap-3 cursor-pointer rounded-xl p-4" style={{ background: '#111', border: '1px solid #1a1a1a' }}>
            <input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} required
              className="mt-0.5 h-4 w-4 shrink-0" style={{ accentColor: '#3B82F6' }} />
            <span className="text-white/45 text-[12px] leading-relaxed">
              I confirm I am <span className="text-white/70 font-semibold">18 years of age or older</span>. I understand Vytal is a <span className="text-white/70 font-semibold">beta test version</span> and its AI-generated plans are <span className="text-white/70">not medical advice</span>. I use it entirely at my own risk and take <span className="text-white/70">full responsibility for any damage or consequence to my health or wellbeing</span>. I agree to the{' '}
              <Link href="/terms" target="_blank" className="underline hover:text-white">Terms</Link> and{' '}
              <Link href="/privacy" target="_blank" className="underline hover:text-white">Privacy Policy</Link>.
            </span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-4 rounded-xl font-bold text-black text-base transition-all duration-300 flex items-center justify-center gap-3"
            style={{
              background: submitting ? 'rgba(59,130,246,0.5)' : 'linear-gradient(135deg, #3B82F6, #22D3EE)',
              boxShadow: submitting ? 'none' : '0 0 30px rgba(59,130,246,0.3)',
            }}
          >
            {submitting ? (<><LoadingSpinner size={20} />Saving...</>) : 'Continue'}
          </button>
        </form>
      </div>
    </div>
  )
}

export default function AcceptPoliciesPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-black" />}>
      <AcceptPoliciesInner />
    </Suspense>
  )
}

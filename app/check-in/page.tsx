'use client'

import { useEffect, useState, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { motion } from 'framer-motion'

type Status = 'loading' | 'success' | 'already' | 'expired' | 'error' | 'unauthenticated'

function CheckInContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const supabase = createClient()
  const tokenId = searchParams.get('token')

  const [status, setStatus] = useState<Status>('loading')
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!tokenId) {
      setStatus('error')
      setMessage('No check-in token found. Please scan a fresh QR code.')
      return
    }

    async function doCheckIn() {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        setStatus('unauthenticated')
        return
      }

      try {
        const res = await fetch('/api/attendance/check-in', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({ tokenId }),
        })
        const data = await res.json()

        if (!res.ok) {
          if (data.error?.toLowerCase().includes('expir')) {
            setStatus('expired')
            setMessage(data.error)
          } else {
            setStatus('error')
            setMessage(data.error || 'Check-in failed')
          }
          return
        }

        if (data.alreadyCheckedIn) {
          setStatus('already')
          setMessage('You already checked in today!')
        } else {
          setStatus('success')
          setMessage('Check-in recorded!')
        }
      } catch {
        setStatus('error')
        setMessage('Something went wrong. Please try again.')
      }
    }

    doCheckIn()
  }, [tokenId]) // eslint-disable-line react-hooks/exhaustive-deps

  const goToDashboard = () => router.push('/member-dashboard')
  const goToLogin = () => router.push(`/login?returnUrl=/check-in?token=${tokenId}`)

  const iconMap: Record<Status, string> = {
    loading: '⏳',
    success: '✅',
    already: '👍',
    expired: '⏰',
    error: '❌',
    unauthenticated: '🔒',
  }

  const titleMap: Record<Status, string> = {
    loading: 'Checking you in...',
    success: 'Checked in!',
    already: 'Already checked in',
    expired: 'QR code expired',
    error: 'Check-in failed',
    unauthenticated: 'Sign in required',
  }

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4"
      style={{ background: '#000' }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-sm rounded-2xl p-8 text-center"
        style={{ background: '#111', border: '1px solid #1a1a1a' }}
      >
        <div
          className="font-syne font-black text-2xl mb-8"
          style={{
            background: 'linear-gradient(135deg, #3B82F6, #22D3EE)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
          }}
        >
          Vytal
        </div>

        {status === 'loading' ? (
          <div className="flex flex-col items-center gap-4">
            <div className="w-12 h-12 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-white/50">Checking you in...</p>
          </div>
        ) : (
          <>
            <div className="text-6xl mb-4">{iconMap[status]}</div>
            <h1 className="font-syne font-black text-2xl text-white mb-2">
              {titleMap[status]}
            </h1>
            {message && <p className="text-white/50 text-sm mb-6">{message}</p>}

            {status === 'success' && (
              <div className="space-y-3">
                <p className="text-white/30 text-xs">Your streak and badges are being updated.</p>
                <button
                  onClick={goToDashboard}
                  className="w-full py-3 rounded-xl font-bold text-black"
                  style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)' }}
                >
                  Go to Dashboard →
                </button>
              </div>
            )}

            {status === 'already' && (
              <button
                onClick={goToDashboard}
                className="w-full py-3 rounded-xl font-bold text-black"
                style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)' }}
              >
                Go to Dashboard →
              </button>
            )}

            {(status === 'expired' || status === 'error') && (
              <p className="text-white/30 text-xs mt-4">Ask your trainer to show a fresh QR code.</p>
            )}

            {status === 'unauthenticated' && (
              <button
                onClick={goToLogin}
                className="w-full py-3 rounded-xl font-bold text-black"
                style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)' }}
              >
                Sign In to Check In →
              </button>
            )}
          </>
        )}
      </motion.div>
    </div>
  )
}

export default function CheckInPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center" style={{ background: '#000' }}>
        <div className="w-10 h-10 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <CheckInContent />
    </Suspense>
  )
}

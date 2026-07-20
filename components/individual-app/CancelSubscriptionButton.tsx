'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { INDIVIDUAL_COLORS } from '@/components/individual/palette'

// Phase 6 Part 8/9 — no dark patterns (Phase 0.6 Section 9): one button, one
// clear confirmation, immediately respected. No "are you sure you want to
// lose your progress" framing — nothing is ever lost by cancelling.
export default function CancelSubscriptionButton({ isTrialing, trialEndsAt }: { isTrialing: boolean; trialEndsAt: string | null }) {
  const router = useRouter()
  const [confirming, setConfirming] = useState(false)
  const [loading, setLoading] = useState(false)

  const cancel = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/individual/subscription/cancel', { method: 'POST' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data.error || 'Could not cancel. Please try again.')
        setLoading(false)
        return
      }
      toast.success(
        isTrialing && trialEndsAt
          ? `Cancelled. You won't be charged, and you'll keep access until ${new Date(trialEndsAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}.`
          : 'Cancelled. You will not be charged again.',
      )
      router.refresh()
    } catch {
      toast.error('Something went wrong. Please try again.')
      setLoading(false)
    }
  }

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="text-xs px-4 py-2 rounded-xl font-semibold"
        style={{ background: '#1a1a1a', color: 'rgba(255,255,255,0.6)' }}
      >
        {isTrialing ? 'Cancel trial' : 'Cancel subscription'}
      </button>
    )
  }

  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-white/50">
        {isTrialing ? "You won't be charged." : 'This takes effect at the end of your current billing period.'}
      </span>
      <button
        type="button"
        onClick={cancel}
        disabled={loading}
        className="text-xs px-4 py-2 rounded-xl font-semibold text-black"
        style={{ background: loading ? 'rgba(239,68,68,0.5)' : '#EF4444' }}
      >
        {loading ? 'Cancelling…' : 'Confirm cancel'}
      </button>
      <button type="button" onClick={() => setConfirming(false)} className="text-xs px-3 py-2 rounded-xl" style={{ color: INDIVIDUAL_COLORS.textFaint }}>
        Never mind
      </button>
    </div>
  )
}

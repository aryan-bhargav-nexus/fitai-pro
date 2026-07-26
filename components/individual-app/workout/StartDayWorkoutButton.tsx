'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { INDIVIDUAL_COLORS } from '@/components/individual/palette'

// Part 2 — the primary action on each day card. Starting is idempotent
// server-side (Phase 2C's startWorkout resumes rather than duplicates), but
// this is only ever rendered when the Training page already knows there's
// no active workout (see ResumeWorkoutBanner's sibling condition), so the
// common path here is always a genuine new start.
export default function StartDayWorkoutButton({ dayLabel }: { dayLabel: string }) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  const start = async () => {
    if (loading) return
    setLoading(true)
    try {
      const res = await fetch('/api/workouts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ dayLabel }) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data.error || 'Could not start workout.')
        setLoading(false)
        return
      }
      router.push('/individual/app/training/workout')
    } catch {
      toast.error('Something went wrong. Please try again.')
      setLoading(false)
    }
  }

  return (
    <button
      type="button"
      onClick={start}
      disabled={loading}
      className="w-full mt-3 py-3 rounded-xl font-bold text-black text-sm min-h-[48px]"
      style={{ background: loading ? 'rgba(59,130,246,0.4)' : INDIVIDUAL_COLORS.gradient }}
    >
      {loading ? 'Starting…' : 'Start Workout'}
    </button>
  )
}

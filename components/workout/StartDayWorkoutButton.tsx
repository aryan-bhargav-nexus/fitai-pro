'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { resolveWorkoutColors, type WorkoutVisualContext } from './palette'

const WORKOUT_ROUTE: Record<WorkoutVisualContext, string> = {
  individual: '/individual/app/training/workout',
  gym: '/member-dashboard/workout',
}

// Part 2 — the primary action on each day card. Starting is idempotent
// server-side (Phase 2C's startWorkout resumes rather than duplicates), but
// this is only ever rendered when the caller already knows there's no
// active workout AND (for Gym) that the current plan is gym_v1 — see
// ResumeWorkoutBanner's sibling condition and the legacy-plan blocked state
// in app/member-dashboard/MemberDashboardClient.tsx — so the common path
// here is always a genuine new start. Phase 2E — `context` is sent so the
// server resolves the correct profile, and selects the palette + the route
// to land on after starting.
export default function StartDayWorkoutButton({ dayLabel, context = 'individual' }: { dayLabel: string; context?: WorkoutVisualContext }) {
  const router = useRouter()
  const COLORS = resolveWorkoutColors(context)
  const [loading, setLoading] = useState(false)

  const start = async () => {
    if (loading) return
    setLoading(true)
    try {
      const res = await fetch('/api/workouts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ dayLabel, context }) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data.error || 'Could not start workout.')
        setLoading(false)
        return
      }
      router.push(WORKOUT_ROUTE[context])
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
      style={{ background: loading ? 'rgb(var(--color-accent) / 0.4)' : COLORS.gradient }}
    >
      {loading ? 'Starting…' : 'Start Workout'}
    </button>
  )
}

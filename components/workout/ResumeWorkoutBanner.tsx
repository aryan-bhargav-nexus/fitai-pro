'use client'

import { useRouter } from 'next/navigation'
import { resolveWorkoutColors, type WorkoutVisualContext } from './palette'

const WORKOUT_ROUTE: Record<WorkoutVisualContext, string> = {
  individual: '/individual/app/training/workout',
  gym: '/member-dashboard/workout',
}

// Part 2 — shown instead of any per-day "Start Workout" button while a
// workout is already in progress, so a double tap can never start a second
// one (the DB only allows one in_progress session per member anyway, but
// this keeps the UI from ever offering the confusing option). Phase 2E —
// `context` selects the palette AND the route to resume into (Gym's active
// workout lives at /member-dashboard/workout, not the Individual route —
// Part 12).
export default function ResumeWorkoutBanner({ dayLabel, context = 'individual' }: { dayLabel: string; context?: WorkoutVisualContext }) {
  const router = useRouter()
  const COLORS = resolveWorkoutColors(context)
  return (
    <button
      type="button"
      onClick={() => router.push(WORKOUT_ROUTE[context])}
      className="w-full rounded-2xl p-4 mb-6 flex items-center justify-between gap-3 text-left min-h-[56px]"
      style={{ background: 'rgb(var(--color-success) / 0.1)', border: `1px solid ${COLORS.emerald}55` }}
    >
      <div>
        <div className="text-[11px] font-bold uppercase tracking-widest mb-0.5" style={{ color: COLORS.emerald }}>Workout in progress</div>
        <div className="text-white/60 text-sm">{dayLabel}</div>
      </div>
      <span className="font-bold text-black text-sm px-4 py-2.5 rounded-xl shrink-0" style={{ background: COLORS.gradient }}>
        Resume Workout
      </span>
    </button>
  )
}

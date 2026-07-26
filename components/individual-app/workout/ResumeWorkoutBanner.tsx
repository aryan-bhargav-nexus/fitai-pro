'use client'

import { useRouter } from 'next/navigation'
import { INDIVIDUAL_COLORS } from '@/components/individual/palette'

// Part 2 — shown instead of any per-day "Start Workout" button while a
// workout is already in progress, so a double tap can never start a second
// one (the DB only allows one in_progress session per member anyway, but
// this keeps the UI from ever offering the confusing option).
export default function ResumeWorkoutBanner({ dayLabel }: { dayLabel: string }) {
  const router = useRouter()
  return (
    <button
      type="button"
      onClick={() => router.push('/individual/app/training/workout')}
      className="w-full rounded-2xl p-4 mb-6 flex items-center justify-between gap-3 text-left min-h-[56px]"
      style={{ background: 'rgba(16,185,129,0.1)', border: `1px solid ${INDIVIDUAL_COLORS.emerald}55` }}
    >
      <div>
        <div className="text-[11px] font-bold uppercase tracking-widest mb-0.5" style={{ color: INDIVIDUAL_COLORS.emerald }}>Workout in progress</div>
        <div className="text-white/60 text-sm">{dayLabel}</div>
      </div>
      <span className="font-bold text-black text-sm px-4 py-2.5 rounded-xl shrink-0" style={{ background: INDIVIDUAL_COLORS.gradient }}>
        Resume Workout
      </span>
    </button>
  )
}

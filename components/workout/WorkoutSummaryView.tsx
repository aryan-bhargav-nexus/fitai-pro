'use client'

import Link from 'next/link'
import { motion, useReducedMotion } from 'framer-motion'
import VyraOrb from '@/components/individual-app/VyraOrb'
import { formatElapsed, type WorkoutSummaryData } from '@/lib/individual/workoutUi'
import { resolveWorkoutColors, type WorkoutVisualContext } from './palette'

const BACK_ROUTE: Record<WorkoutVisualContext, string> = {
  individual: '/individual/app/training',
  gym: '/member-dashboard/training',
}
const BACK_LABEL: Record<WorkoutVisualContext, string> = {
  individual: 'Back to Training',
  gym: 'Back to Training',
}

// Part 17 — deliberately simple: no per-exercise breakdown, no PRs, no
// trend comparisons. Just what actually happened in this one workout.
// Phase 2E — `context` only changes the palette and the "back to" target.
// Phase 4B — Gym now has its own routed Training page
// (app/member-dashboard/training), so both products land back on Training,
// not Gym's old flat dashboard root.
export default function WorkoutSummaryView({ summary, dayLabel, context = 'individual' }: { summary: WorkoutSummaryData; dayLabel: string; context?: WorkoutVisualContext }) {
  const COLORS = resolveWorkoutColors(context)
  const reduceMotion = useReducedMotion()
  return (
    <div className="max-w-md mx-auto text-center py-10">
      {/* Vytal OS §17/§25 — the win moment a completed workout earns after
          the effort the logger puts in getting here: VyraOrb's `celebrating`
          state alongside a warmer entrance motion, not just a static tick. */}
      <div className="relative w-16 h-16 mx-auto mb-5">
        <motion.div
          className="absolute inset-0 rounded-full flex items-center justify-center text-2xl text-black"
          style={{ background: COLORS.gradient }}
          initial={reduceMotion ? undefined : { scale: 0.7, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: reduceMotion ? 0.2 : 0.4, ease: 'easeOut' }}
          aria-hidden="true"
        >
          ✓
        </motion.div>
        <div className="absolute -top-1.5 -right-1.5">
          <VyraOrb state="celebrating" size={18} context={context} />
        </div>
      </div>
      <h1 className="font-syne font-black text-2xl text-white mb-1">Workout complete</h1>
      <p className="text-white/40 text-sm mb-8">{dayLabel} · {formatElapsed(summary.durationSeconds)}</p>

      <div className="grid grid-cols-2 gap-3 mb-8 text-left">
        <SummaryTile label="Completed" value={summary.exercisesCompleted} colors={COLORS} />
        <SummaryTile label="Skipped" value={summary.exercisesSkipped} colors={COLORS} />
        <SummaryTile label="Sets logged" value={summary.totalSetsLogged} colors={COLORS} />
        <SummaryTile label="Volume" value={summary.totalVolumeKg > 0 ? `${summary.totalVolumeKg}kg` : '—'} colors={COLORS} />
      </div>

      <Link
        href={BACK_ROUTE[context]}
        className="inline-flex items-center justify-center w-full sm:w-auto px-8 py-3.5 rounded-xl font-bold text-black text-sm min-h-[48px]"
        style={{ background: COLORS.gradient }}
      >
        {BACK_LABEL[context]}
      </Link>
    </div>
  )
}

function SummaryTile({ label, value, colors }: { label: string; value: string | number; colors: ReturnType<typeof resolveWorkoutColors> }) {
  return (
    <div className="rounded-xl p-4" style={{ background: colors.card, border: `1px solid ${colors.cardBorder}` }}>
      <div className="text-white font-syne font-bold text-xl">{value}</div>
      <div className="text-white/40 text-[11px] uppercase tracking-wide mt-1">{label}</div>
    </div>
  )
}

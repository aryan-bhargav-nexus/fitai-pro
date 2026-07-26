import Link from 'next/link'
import { INDIVIDUAL_COLORS } from '@/components/individual/palette'
import { formatElapsed, type WorkoutSummaryData } from '@/lib/individual/workoutUi'

// Part 17 — deliberately simple: no per-exercise breakdown, no PRs, no
// trend comparisons. Just what actually happened in this one workout.
export default function WorkoutSummaryView({ summary, dayLabel }: { summary: WorkoutSummaryData; dayLabel: string }) {
  return (
    <div className="max-w-md mx-auto text-center py-10">
      <div
        className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-5 text-2xl text-black"
        style={{ background: INDIVIDUAL_COLORS.gradient }}
        aria-hidden="true"
      >
        ✓
      </div>
      <h1 className="font-syne font-black text-2xl text-white mb-1">Workout complete</h1>
      <p className="text-white/40 text-sm mb-8">{dayLabel} · {formatElapsed(summary.durationSeconds)}</p>

      <div className="grid grid-cols-2 gap-3 mb-8 text-left">
        <SummaryTile label="Completed" value={summary.exercisesCompleted} />
        <SummaryTile label="Skipped" value={summary.exercisesSkipped} />
        <SummaryTile label="Sets logged" value={summary.totalSetsLogged} />
        <SummaryTile label="Volume" value={summary.totalVolumeKg > 0 ? `${summary.totalVolumeKg}kg` : '—'} />
      </div>

      <Link
        href="/individual/app/training"
        className="inline-flex items-center justify-center w-full sm:w-auto px-8 py-3.5 rounded-xl font-bold text-black text-sm min-h-[48px]"
        style={{ background: INDIVIDUAL_COLORS.gradient }}
      >
        Back to Training
      </Link>
    </div>
  )
}

function SummaryTile({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl p-4" style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}>
      <div className="text-white font-syne font-bold text-xl">{value}</div>
      <div className="text-white/40 text-[11px] uppercase tracking-wide mt-1">{label}</div>
    </div>
  )
}

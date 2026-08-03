import Link from 'next/link'
import { resolveWorkoutColors, type WorkoutVisualContext } from './palette'
import { computeSessionDurationSeconds, formatElapsed } from '@/lib/individual/workoutUi'
import type { WorkoutHistoryItem } from '@/lib/services/workout'

// Phase 2F Part 5 — the shared history list, used by both Individual and
// Gym (Part 16: one component, not two unrelated screens). Presentational
// only — the calling server page already resolved `items` via
// getWorkoutHistory, so this never fetches on its own.

interface WorkoutHistoryListProps {
  items: WorkoutHistoryItem[]
  context: WorkoutVisualContext
  /** e.g. "/individual/app/training/history" or "/member-dashboard/history" — each item links to `${detailBasePath}/${item.id}`. */
  detailBasePath: string
}

function formatHistoryDate(iso: string): string {
  const date = new Date(iso)
  const now = new Date()
  const isToday = date.toDateString() === now.toDateString()
  if (isToday) return 'Today'
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export default function WorkoutHistoryList({ items, context, detailBasePath }: WorkoutHistoryListProps) {
  const COLORS = resolveWorkoutColors(context)

  if (items.length === 0) {
    return (
      <div className="rounded-2xl p-8 md:p-12 text-center" style={{ background: COLORS.card, border: `1px solid ${COLORS.cardBorder}` }}>
        <h2 className="font-syne font-bold text-lg text-white mb-2">No workouts yet</h2>
        <p className="text-white/50 text-sm leading-relaxed">Your completed workouts will appear here.</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      {items.map(item => {
        const ended = item.completed_at ?? item.abandoned_at ?? item.started_at
        const durationLabel = formatElapsed(computeSessionDurationSeconds(item.started_at, ended))
        return (
          <Link
            key={item.id}
            href={`${detailBasePath}/${item.id}`}
            className="rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-3 transition-colors"
            style={{ background: COLORS.card, border: `1px solid ${COLORS.cardBorder}` }}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <span className="text-white font-syne font-bold text-sm truncate">{item.source_day_label}</span>
                {item.status === 'abandoned' && (
                  <span className="text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-full shrink-0" style={{ background: 'rgb(var(--color-warning) / 0.15)', color: 'rgb(var(--color-warning))' }}>
                    Abandoned
                  </span>
                )}
              </div>
              <p className="text-white/40 text-xs">
                {formatHistoryDate(item.started_at)} · {durationLabel} · {item.exerciseCount} exercise{item.exerciseCount === 1 ? '' : 's'}
              </p>
            </div>
            <span className="text-white/20 text-lg shrink-0" aria-hidden="true">›</span>
          </Link>
        )
      })}
    </div>
  )
}

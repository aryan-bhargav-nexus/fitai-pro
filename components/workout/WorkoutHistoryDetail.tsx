import { resolveWorkoutColors, type WorkoutVisualContext } from './palette'
import { formatPerformance, computeSessionDurationSeconds, formatElapsed } from '@/lib/individual/workoutUi'
import type { WorkoutBundle } from '@/lib/services/workout'

// Phase 2F Part 6/7 — the shared historical-workout detail view, used by
// both Individual and Gym. Reuses formatPerformance (already produces the
// exact "80kg × 8" / "16 reps" / "45 sec" / "26kg × 40 sec" strings the
// modality needs) rather than re-deriving set formatting. Completed and
// abandoned workouts are rendered identically except for the status badge —
// neither is ever hidden, and a skipped exercise is always labeled
// "Skipped," never rendered as if it were completed (Part 7).

export default function WorkoutHistoryDetail({ bundle, context }: { bundle: WorkoutBundle; context: WorkoutVisualContext }) {
  const COLORS = resolveWorkoutColors(context)
  const { session, exercises } = bundle
  const ended = session.completed_at ?? session.abandoned_at ?? session.started_at
  const durationLabel = formatElapsed(computeSessionDurationSeconds(session.started_at, ended))
  const dateLabel = new Date(session.started_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-2xl p-4 sm:p-5" style={{ background: COLORS.card, border: `1px solid ${COLORS.cardBorder}` }}>
        <div className="flex items-center gap-2 mb-1 flex-wrap">
          <h1 className="text-white font-syne font-black text-xl">{session.source_day_label}</h1>
          {session.status === 'abandoned' && (
            <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-1 rounded-full shrink-0" style={{ background: 'rgb(var(--color-warning) / 0.15)', color: 'rgb(var(--color-warning))' }}>
              Abandoned
            </span>
          )}
          {session.status === 'completed' && (
            <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-1 rounded-full shrink-0" style={{ background: 'rgb(var(--color-success) / 0.15)', color: COLORS.emerald }}>
              Completed
            </span>
          )}
        </div>
        <p className="text-white/40 text-xs">{dateLabel} · {durationLabel} · {exercises.length} exercise{exercises.length === 1 ? '' : 's'}</p>
      </div>

      {exercises.map(ex => (
        <div key={ex.id} className="rounded-2xl p-4 sm:p-5" style={{ background: COLORS.card, border: `1px solid ${COLORS.cardBorder}` }}>
          <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
            <h2 className="text-white font-syne font-bold text-sm">{ex.exercise_name}</h2>
            {ex.status === 'skipped' && (
              <span className="text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-full shrink-0" style={{ background: 'rgb(var(--color-warning) / 0.15)', color: 'rgb(var(--color-warning))' }}>
                Skipped
              </span>
            )}
          </div>
          {ex.status === 'skipped' && ex.skipped_reason && (
            <p className="text-xs mb-3" style={{ color: 'rgb(var(--color-warning))' }}>Reason: {ex.skipped_reason}</p>
          )}
          {ex.sets.length === 0 ? (
            <p className="text-white/30 text-xs">No sets logged.</p>
          ) : (
            <div className="flex flex-col gap-1.5">
              {ex.sets.map(set => (
                <div key={set.id} className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-white/40 shrink-0">Set {set.set_number}{set.set_type !== 'working' ? ` (${set.set_type})` : ''}</span>
                  <span className="text-white font-medium text-right">{formatPerformance(ex.tracking_modality, set)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

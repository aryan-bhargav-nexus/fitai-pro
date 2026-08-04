'use client'

import { useEffect, useRef, useState } from 'react'
import { resolveWorkoutColors, type WorkoutVisualContext } from './palette'
import { formatElapsed } from '@/lib/individual/workoutUi'

interface RestTimerProps {
  /** Prescribed rest duration for the set just logged. */
  seconds: number
  context?: WorkoutVisualContext
  onDismiss: () => void
}

// Additive UX only (Part J) — this never touches set-logging, modality
// validation, or any persisted state; it's a local countdown the logger
// shows after a set is saved and forgets the instant it's dismissed or a
// new one starts. Callers force a fresh countdown by remounting with a new
// `key` (see ExerciseCard) rather than this component reacting to `seconds`
// changing in place, so the anchor timestamp below is always right.
export default function RestTimer({ seconds, context = 'individual', onDismiss }: RestTimerProps) {
  const COLORS = resolveWorkoutColors(context)
  const [remaining, setRemaining] = useState(seconds)
  // Announced separately from the visible countdown, and only at coarse
  // 15s boundaries plus start/complete — a per-second aria-live update
  // would be disruptive to screen-reader users (§10/§27).
  const [announcement, setAnnouncement] = useState(`Resting, ${formatElapsed(seconds)} remaining`)
  const lastAnnouncedRef = useRef(seconds)

  useEffect(() => {
    if (seconds <= 0) return
    // Anchored to a wall-clock end time, not a naive per-tick decrement —
    // stays correct even if the tab is backgrounded/throttled.
    const endAt = Date.now() + seconds * 1000
    const tick = () => {
      const next = Math.max(0, Math.round((endAt - Date.now()) / 1000))
      setRemaining(next)
      if (next === 0) {
        setAnnouncement('Rest complete')
        lastAnnouncedRef.current = next
      } else if (lastAnnouncedRef.current - next >= 15) {
        setAnnouncement(`Resting, ${formatElapsed(next)} remaining`)
        lastAnnouncedRef.current = next
      }
    }
    tick()
    const id = setInterval(tick, 250)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (remaining !== 0) return
    const t = setTimeout(onDismiss, 1500)
    return () => clearTimeout(t)
  }, [remaining, onDismiss])

  if (seconds <= 0) return null

  const pct = Math.max(0, Math.min(100, ((seconds - remaining) / seconds) * 100))

  return (
    <div
      className="rounded-xl px-4 py-3 mb-3 flex items-center justify-between gap-3"
      style={{ background: 'rgb(var(--color-success) / 0.08)', border: `1px solid ${COLORS.emerald}40` }}
    >
      <span className="sr-only" role="status" aria-live="polite">{announcement}</span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[11px] font-bold uppercase tracking-widest" style={{ color: COLORS.emerald }}>
            {remaining === 0 ? 'Rest complete' : 'Resting'}
          </span>
          <span className="font-mono font-bold text-sm text-white">{formatElapsed(remaining)}</span>
        </div>
        <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'rgb(var(--color-fg) / 0.08)' }}>
          <div
            className="h-full rounded-full motion-safe:transition-[width] motion-safe:duration-1000 motion-safe:ease-linear"
            style={{ width: `${pct}%`, background: COLORS.gradient }}
          />
        </div>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="shrink-0 text-xs font-semibold px-3 py-2 rounded-lg min-h-[36px]"
        style={{ color: 'rgb(var(--color-fg) / 0.5)' }}
      >
        Skip
      </button>
    </div>
  )
}

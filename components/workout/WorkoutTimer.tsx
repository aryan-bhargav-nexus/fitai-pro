'use client'

import { useEffect, useState } from 'react'
import { computeElapsedSeconds, formatElapsed } from '@/lib/individual/workoutUi'

// Part 4 — ticks from workout_sessions.started_at, the DB source of truth,
// never a local counter starting at zero. A refresh mid-workout recomputes
// the same elapsed time from the same timestamp instead of resetting.
// Fully generic — no color/audience dependency, so it moved to
// components/workout/ unchanged (Phase 2E Part 2/9) rather than being
// duplicated per product.
export default function WorkoutTimer({ startedAt }: { startedAt: string }) {
  const [elapsed, setElapsed] = useState(() => computeElapsedSeconds(startedAt))

  useEffect(() => {
    setElapsed(computeElapsedSeconds(startedAt))
    const id = setInterval(() => setElapsed(computeElapsedSeconds(startedAt)), 1000)
    return () => clearInterval(id)
  }, [startedAt])

  return (
    <span className="tabular-nums font-mono" aria-label={`Elapsed workout time: ${formatElapsed(elapsed)}`}>
      {formatElapsed(elapsed)}
    </span>
  )
}

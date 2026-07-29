// Vytal — Phase 4B Home hero. Pure, dependency-free helper deciding which
// plan day to surface as "up next" on Home. Never invents a day-of-week
// schedule (no such data exists server-side, and Part 38 forbids inventing
// plan-schema semantics) — it only rotates through the member's own plan
// days, anchored to their own most recent *completed* session so the
// suggestion tracks real progress instead of always parking on Day 1.

export interface NextDayCandidate {
  day: string
  focus?: string
  exercises?: unknown[]
}

export interface LastCompletedSession {
  source_day_label: string
  status: 'completed' | 'abandoned'
}

/** Resolves which plan day to show as "up next" — the day after the last
 *  *completed* session's day, wrapping around the split; falls back to the
 *  first day when there's no completed history yet, or the last session's
 *  day isn't found in the current plan (e.g. the plan was regenerated). */
export function resolveNextDay<T extends NextDayCandidate>(days: T[], lastSession: LastCompletedSession | null | undefined): T | null {
  if (!days.length) return null
  if (!lastSession || lastSession.status !== 'completed') return days[0]

  const idx = days.findIndex(d => d.day === lastSession.source_day_label)
  if (idx === -1) return days[0]
  return days[(idx + 1) % days.length]
}

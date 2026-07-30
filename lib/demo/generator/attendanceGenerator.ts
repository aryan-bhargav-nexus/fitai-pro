import { shuffle, chance } from './rng'
import type { MemberSpec, MemberCategory } from './populationModel'

// Vytal — Developer Demo Gym Generator: attendance pattern generator. Pure,
// no I/O. The brief is explicit that "attendance should not look random —
// create believable patterns," so this deliberately does NOT roll one
// independent probability per calendar day. Instead: pick this member's
// "usual gym days" (a subset of weekdays, sized to profiles.days_available —
// the same field the real onboarding flow and Vytal Score already use as
// the attendance-target proxy), then roll a per-WEEK adherence probability
// against those usual days, with the probability itself shaped by category
// across the window (flat for 'consistent'/'elite', front-loaded then
// silent for 'inactive', declining across the window for 'declining', etc).
// This produces the same recognizable weekly rhythm a real member's
// attendance has, not white noise.

const DAY_MS = 24 * 60 * 60 * 1000
function weekdayOf(daysAgo: number): number {
  return new Date(Date.now() - daysAgo * DAY_MS).getDay() // 0 = Sunday .. 6 = Saturday
}

function usualWeekdays(spec: MemberSpec, rng: () => number): Set<number> {
  if (spec.category === 'weekend_only') return new Set([0, 6])
  const pool = shuffle(rng, [0, 1, 2, 3, 4, 5, 6])
  return new Set(pool.slice(0, spec.daysAvailable))
}

/** Per-week adherence probability (chance a "usual day" this week is
 *  actually attended), 0 = oldest week of the window, weekIndex increases
 *  toward the present. */
function weeklyAdherence(category: MemberCategory, weekIndex: number, totalWeeks: number): number {
  const progress = totalWeeks <= 1 ? 1 : weekIndex / (totalWeeks - 1) // 0 (oldest) -> 1 (most recent)
  switch (category) {
    case 'elite': return 0.92
    case 'consistent': return 0.82
    case 'weekend_only': return 0.78
    case 'nutrition_failure': return 0.75
    case 'plateaued': return 0.55
    case 'rehab': return 0.45
    case 'declining':
      // High in the past, tapering hard toward the present — this is what
      // makes evaluateAttendanceDeclining's recent-vs-previous-window
      // comparison actually trip for a randomly-generated declining member.
      return 0.85 - progress * 0.7
    case 'returning': {
      // Active in the first third, silent in the middle third, resumed in
      // the final third.
      if (progress < 0.33) return 0.75
      if (progress < 0.66) return 0.03
      return 0.8
    }
    case 'inactive':
      // Some activity when they first joined, then nothing — the tail end
      // (most recent weeks) must be zero for attendance.inactive to trip.
      return progress < 0.25 ? 0.4 : 0
    case 'new':
      // Only the most recent week or so has any attendance at all.
      return progress > 0.85 ? 0.55 : 0
  }
}

/** Returns a sorted (descending) list of daysAgo values — one per attended
 *  day — within [0, historyDays). Deterministic given the same rng stream. */
export function generateAttendanceDays(spec: MemberSpec, historyDays: number, rng: () => number): number[] {
  const usual = usualWeekdays(spec, rng)
  const totalWeeks = Math.max(1, Math.ceil(historyDays / 7))
  const days: number[] = []

  for (let daysAgo = historyDays - 1; daysAgo >= 0; daysAgo--) {
    if (!usual.has(weekdayOf(daysAgo))) continue
    const weekIndex = Math.floor((historyDays - 1 - daysAgo) / 7)
    const probability = weeklyAdherence(spec.category, weekIndex, totalWeeks)
    if (probability > 0 && chance(rng, probability)) days.push(daysAgo)
  }

  return days.sort((a, b) => b - a)
}

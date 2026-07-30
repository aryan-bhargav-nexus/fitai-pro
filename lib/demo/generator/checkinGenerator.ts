import { randInt, chance, clamp } from './rng'
import { GOOD, type RawAnswers } from '@/lib/demo/intelligenceScenarios'
import type { MemberSpec, MemberCategory } from './populationModel'

// Vytal — Developer Demo Gym Generator: weekly check-in series generator.
// Pure, no I/O. Reuses the SAME RawAnswers shape and GOOD baseline the
// existing hand-authored demo scenarios (lib/demo/intelligenceScenarios.ts)
// already established and the real signal-detection rules key on — this
// module only decides which raw 1-5 answers a given category's member
// would plausibly give across a longer, semi-randomized weekly series, and
// leaves row construction (started_at/completed_at + score normalization)
// to that file's own `checkinRow` builder, which the orchestrator calls
// directly. No score-normalization logic is duplicated here.

export interface CheckinSpecEntry { daysAgo: number; raw: RawAnswers }

function jitter(rng: () => number, value: number, spread = 1): number {
  return clamp(Math.round(value + randInt(rng, -spread, spread)), 1, 5)
}

/** How this category's answers trend as we move from the oldest checkin in
 *  the series to the most recent one (progress 0 -> 1). Returns a RawAnswers
 *  "target" that generateCheckinSeries jitters around, so a declining member
 *  visibly worsens over the series rather than just being noisy. */
function targetForProgress(category: MemberCategory, progress: number): RawAnswers {
  switch (category) {
    case 'elite':
      return { energy: 5, recovery: 5, soreness: 2, workout_difficulty: 3, nutrition_adherence: 5 }
    case 'consistent':
    case 'weekend_only':
      return { ...GOOD }
    case 'plateaued':
      // Workouts read as increasingly "too easy" (5) — the classic plateau
      // signature (workout.too_easy) — while everything else stays fine.
      return { ...GOOD, workout_difficulty: progress > 0.5 ? 5 : 4 }
    case 'nutrition_failure':
      return { ...GOOD, nutrition_adherence: 2 }
    case 'rehab':
      return { energy: 3, recovery: 3, soreness: 4, workout_difficulty: 2, nutrition_adherence: 3 }
    case 'declining': {
      // Energy/recovery worsen as progress -> 1 (most recent).
      const worsen = Math.round(progress * 3) // 0..3
      return { energy: clamp(5 - worsen, 1, 5), recovery: clamp(5 - worsen, 1, 5), soreness: clamp(2 + worsen, 1, 5), workout_difficulty: 3, nutrition_adherence: clamp(4 - worsen, 1, 5) }
    }
    case 'returning':
      // Sparse anyway (few entries generated at all — see cadence below);
      // whichever entries exist read as ordinarily healthy.
      return { ...GOOD }
    case 'inactive':
    case 'new':
      return { ...GOOD }
  }
}

/** Fraction of the theoretically-weekly cadence this category actually
 *  completes (a real member skips weeks; this is never literally
 *  floor(historyDays/7) check-ins for anyone). */
function completionRate(category: MemberCategory): number {
  switch (category) {
    case 'elite': return 0.95
    case 'consistent': return 0.85
    case 'weekend_only': return 0.6
    case 'nutrition_failure': return 0.75
    case 'plateaued': return 0.7
    case 'declining': return 0.75
    case 'rehab': return 0.6
    case 'returning': return 0.3
    case 'inactive': return 0.1
    case 'new': return 0.3
  }
}

export function generateCheckinSeries(spec: MemberSpec, historyDays: number, rng: () => number): CheckinSpecEntry[] {
  const totalSlots = Math.max(1, Math.floor(historyDays / 7))
  const entries: CheckinSpecEntry[] = []
  const rate = completionRate(spec.category)

  for (let slot = 0; slot < totalSlots; slot++) {
    if (!chance(rng, rate)) continue
    const progress = totalSlots <= 1 ? 1 : slot / (totalSlots - 1)
    // Slot 0 = oldest (closest to historyDays ago), last slot = most recent
    // (closest to today) — spaced roughly a week apart with a few days of
    // jitter so consecutive check-ins don't land on an unnaturally exact
    // 7-day grid.
    const daysAgo = Math.max(0, Math.round((totalSlots - 1 - slot) * 7 + randInt(rng, -2, 2)))
    const target = targetForProgress(spec.category, progress)
    entries.push({
      daysAgo,
      raw: {
        energy: jitter(rng, target.energy),
        recovery: jitter(rng, target.recovery),
        soreness: jitter(rng, target.soreness),
        workout_difficulty: jitter(rng, target.workout_difficulty),
        nutrition_adherence: jitter(rng, target.nutrition_adherence),
      },
    })
  }

  return entries.sort((a, b) => b.daysAgo - a.daysAgo)
}

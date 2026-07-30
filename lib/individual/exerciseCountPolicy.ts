import { getExerciseById } from './exerciseLibrary'

// Vytal — deterministic exercise-count policy (Phase 5, Workout Reliability
// Part 4). Shared by both Individual and Gym generation because the
// underlying question is the same for both audiences: "how many exercises
// make a realistic, well-structured training day," given whatever the
// profile actually tells us. Neither generator previously stated a target
// count at all — the schema only bounded it loosely (1-12) — so the model
// had no signal beyond its own default, which tends toward a short,
// generic-feeling 4-exercise day regardless of how much time or training
// history the person actually has.
//
// Deliberately NOT a single "correct" number — there isn't one. This is a
// bounded [min, max] RANGE, chosen from whichever concrete signal is
// available (session duration when Individual has it; training experience
// otherwise), nudged up one notch for a richer paid tier. It is:
//   - a PROMPT instruction (told to the model as a target), and
//   - a VALIDATION floor (see validateGymWorkoutPlan / the Individual
//     equivalent) — a day with FEWER than `min` exercises is treated as a
//     validation failure feeding the existing repair-retry loop, exactly
//     like an invalid exercise_id. The upper bound is prompt guidance only,
//     not enforced at validation time — a slightly fuller day than
//     requested is not the failure mode we observed; a sparse one is.

export interface ExerciseCountRange {
  min: number
  max: number
  /** Short, human-readable reason the range was chosen this way — surfaced in the prompt so the model understands it's not arbitrary. */
  rationale: string
}

const DURATION_BANDS: { maxMinutes: number; min: number; max: number }[] = [
  { maxMinutes: 30, min: 3, max: 5 },
  { maxMinutes: 45, min: 4, max: 6 },
  { maxMinutes: 60, min: 5, max: 7 },
  { maxMinutes: 75, min: 6, max: 8 },
  { maxMinutes: Infinity, min: 7, max: 9 },
]

const EXPERIENCE_BANDS: Record<'beginner' | 'intermediate' | 'advanced', { min: number; max: number }> = {
  // Beginners: fewer exercises, prioritizing movement competency and
  // recoverable volume over variety (mirrors TRAINING_INTELLIGENCE_RULES
  // rule 2 in lib/individual/generation.ts).
  beginner: { min: 4, max: 6 },
  intermediate: { min: 5, max: 7 },
  advanced: { min: 6, max: 8 },
}

function normalizeExperience(raw: string): 'beginner' | 'intermediate' | 'advanced' {
  const v = (raw || '').toLowerCase()
  if (v.includes('beginner')) return 'beginner'
  if (v.includes('advanced')) return 'advanced'
  return 'intermediate'
}

/**
 * Individual always has session_duration_minutes, so it drives the range
 * directly — the most concrete, member-specific constraint available. Gym
 * has no session-duration input today, so it falls back to
 * training_experience. plan_tier "elite" gets +1 to the upper bound only
 * (a richer plan should never mean FEWER exercises than a standard one).
 */
export function resolveExerciseCountRange(opts: {
  experience: string
  sessionDurationMinutes?: number | null
  planTier?: string | null
}): ExerciseCountRange {
  let base: { min: number; max: number }
  let rationale: string

  if (opts.sessionDurationMinutes != null) {
    const band = DURATION_BANDS.find(b => opts.sessionDurationMinutes! <= b.maxMinutes)!
    base = { min: band.min, max: band.max }
    rationale = `a ${opts.sessionDurationMinutes}-minute session`
  } else {
    const key = normalizeExperience(opts.experience)
    base = EXPERIENCE_BANDS[key]
    rationale = `${key} training experience`
  }

  const tier = (opts.planTier || '').toLowerCase()
  const max = tier === 'elite' ? base.max + 1 : base.max
  return { min: base.min, max, rationale }
}

/** Prompt-facing instruction line — kept in one place so both generators phrase it identically. */
export function exerciseCountPromptRule(range: ExerciseCountRange): string {
  return `EXERCISE COUNT — each training day should include approximately ${range.min}-${range.max} exercises (based on ${range.rationale}). Do not pad with filler exercises, but do not under-build a sparse, incomplete-feeling session either — every day must have at least ${range.min}.`
}

/**
 * Movement-coverage guard (Phase 5 Part 5): deliberately lightweight, not a
 * programming engine. Catches the specific failure mode called out in the
 * brief — e.g. an "upper day" that accidentally becomes four chest
 * exercises — without trying to encode a real periodization model. Only
 * fires once a day has enough exercises for the question to be meaningful;
 * a genuinely short day (3 exercises) legitimately can share one pattern
 * (e.g. a leg-day finisher block) without that being a quality problem.
 */
export function hasMovementPatternCollapse(exerciseIds: string[]): boolean {
  if (exerciseIds.length < 4) return false
  const counts = new Map<string, number>()
  for (const id of exerciseIds) {
    const entry = getExerciseById(id)
    if (!entry) continue
    counts.set(entry.movement_pattern, (counts.get(entry.movement_pattern) ?? 0) + 1)
  }
  if (counts.size === 0) return false
  let maxCount = 0
  counts.forEach(count => { if (count > maxCount) maxCount = count })
  return maxCount / exerciseIds.length > 0.6
}

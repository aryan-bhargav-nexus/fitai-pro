import { callJsonModelWithValidation } from '@/lib/gemini'
import { resolveEquipmentTags, filterExercisesByEquipment, getExerciseById, type EquipmentTag } from '@/lib/individual/exerciseLibrary'
import { resolveExerciseCountRange, exerciseCountPromptRule, hasMovementPatternCollapse } from '@/lib/individual/exerciseCountPolicy'
import { GYM_WORKOUT_PLAN_SCHEMA, type GymWorkoutPlan } from './planSchema'

// Vytal Gym — canonical workout plan generation (Phase 2E.1). Replaces the
// old free-text generateWorkoutPlan (lib/gemini.ts, still used unchanged for
// the free-tier 3-day taster and Individual's own paid generation is a
// separate module entirely — see lib/individual/generation.ts) for the ONE
// path that creates a Gym member's real, full workout plan: the non-
// Individual, non-free branch of app/api/generate-plans/route.ts, covering
// onboarding, profile-triggered regeneration, and manual regeneration alike
// (Part 11 — there is exactly one producer to fix).
//
// Same architectural choice as Individual's Training Intelligence (Part 6):
// exercise SELECTION is constrained BEFORE the model runs (an
// equipment-filtered candidate list drawn from the shared canonical
// catalog), and the model's output is validated — including a catalog-
// existence check a Zod schema alone cannot express — with one repair retry,
// never trusted merely because the prompt asked nicely.

export interface GymProfileForAI {
  name: string
  age: number | null
  gender: string | null
  primary_goal: string
  training_experience: string
  days_available: number
  available_equipment: string[] | 'standard gym assumed'
  sport: string
  position: string
  team: string
  competition_date: string
  injury_history: string
  medical_considerations: string
  plan_tier: string
  // Phase 2E.1.1 Part 1 — the free-tier 3-day taster now goes through this
  // same canonical generator (no more legacy-free-text taster exception for
  // Gym), so it needs the same "generate fewer days" instruction Individual's
  // old free generator gave via its own preview flag.
  preview?: boolean
}

// Unlike Individual's equipmentCandidateBlock (lib/individual/generation.ts),
// this includes each exercise's tracking_modality directly in the candidate
// line — Gym's prescription schema needs the model to write a rep-based vs
// time-based "reps" descriptor correctly on the FIRST attempt (Individual's
// schema doesn't need this: its `reps` field is always freeform regardless
// of modality, and modality is resolved independently at workout-start).
function gymCandidateBlock(equipmentTags: Set<EquipmentTag>, experience: string): string {
  const candidates = filterExercisesByEquipment(equipmentTags)
  const lines = candidates.map(ex =>
    `${ex.exercise_id} | ${ex.name} | modality:${ex.tracking_modality} | pattern:${ex.movement_pattern} | primary:${ex.primary_muscles.join('/')} | equipment:${ex.equipment.join('/')} | difficulty:${ex.difficulty}`,
  )
  return `AVAILABLE EXERCISES (select exercise_id ONLY from this list — never invent one; format is "exercise_id | name | modality | movement pattern | primary muscles | equipment | difficulty"). "modality" tells you how to phrase "reps": load_reps/reps_only exercises need a rep range like "8-10" or "12-15"; duration/load_duration exercises need a time like "45 sec" or "30 sec/side". The person's training_experience is "${experience}" — beginners should draw mostly from difficulty:beginner/intermediate entries; advanced users may draw from any:\n${lines.join('\n')}`
}

const TIER_DEPTH_RULE = `PLAN DEPTH — the member's plan_tier is "PLAN_TIER_PLACEHOLDER":
- "elite": the most comprehensive programme — richer per-exercise coaching cues in "cue", a brief mobility/recovery note in each day's "notes", and use the upper end of their available days.
- "pro": an enhanced, more detailed plan with fuller cues.
- "starter" or "standard": a clear, effective, well-structured plan.`

/** Exported for tests — pure, no network. Validates BOTH structure (Zod) and
 *  the two things Zod cannot express on its own: that every exercise_id
 *  actually resolves against the canonical catalog, and that each day meets
 *  the minimum exercise-count floor (Phase 5 Part 4) and isn't collapsed
 *  onto a single movement pattern (Phase 5 Part 5). All three are validation
 *  failures like any other, feeding the same repair-retry loop as a
 *  malformed field — never silently name-matched, dropped, or padded. */
export function validateGymWorkoutPlan(
  raw: unknown,
  countRange?: { min: number; max: number },
): { success: true; data: GymWorkoutPlan } | { success: false; error: unknown } {
  const parsed = GYM_WORKOUT_PLAN_SCHEMA.safeParse(raw)
  if (!parsed.success) return { success: false, error: parsed.error }

  const invalidIds = new Set<string>()
  const days = parsed.data.days.map(day => ({
    ...day,
    exercises: day.exercises.map(ex => {
      const catalogEntry = getExerciseById(ex.exercise_id)
      if (!catalogEntry) {
        invalidIds.add(ex.exercise_id)
        return ex
      }
      // Part 10 defense in depth: the displayed name always comes from the
      // catalog, never trusted as the model's echoed copy — so even a subtly
      // "wrong" name the model wrote can never reach a member's screen.
      return { ...ex, name: catalogEntry.name }
    }),
  }))

  if (invalidIds.size > 0) {
    return {
      success: false,
      error: `Unknown exercise_id(s) not found in the canonical catalog: ${Array.from(invalidIds).join(', ')}. Every exercise_id must be selected ONLY from the AVAILABLE EXERCISES list — never invented, never a name-based guess.`,
    }
  }

  if (countRange) {
    const sparseDays = days.filter(d => d.exercises.length < countRange.min)
    if (sparseDays.length > 0) {
      return {
        success: false,
        error: `Day(s) ${sparseDays.map(d => d.day).join(', ')} have fewer than the required ${countRange.min} exercises. Every training day must include at least ${countRange.min} exercises.`,
      }
    }
  }

  const collapsedDays = days.filter(d => hasMovementPatternCollapse(d.exercises.map(ex => ex.exercise_id)))
  if (collapsedDays.length > 0) {
    return {
      success: false,
      error: `Day(s) ${collapsedDays.map(d => d.day).join(', ')} draw too heavily from a single movement pattern. Vary movement patterns across the day for balanced training (e.g. an upper day should not become all one pressing pattern).`,
    }
  }

  return { success: true, data: { ...parsed.data, days } }
}

export async function generateGymWorkoutPlan(profile: GymProfileForAI): Promise<GymWorkoutPlan> {
  const equipmentTags = resolveEquipmentTags(
    Array.isArray(profile.available_equipment) ? profile.available_equipment : ['Full commercial gym'],
  )
  const candidateBlock = gymCandidateBlock(equipmentTags, profile.training_experience)
  const tierRule = TIER_DEPTH_RULE.replace('PLAN_TIER_PLACEHOLDER', profile.plan_tier || 'standard')
  // No session-duration input exists for Gym profiles today, so the range is
  // driven by training_experience (see exerciseCountPolicy.ts's fallback).
  // Skipped entirely in preview mode — the 3-day taster already has its own
  // exact-count override (previewRule below) and shouldn't also be told a
  // normal-length day's range.
  const countRange = profile.preview ? null : resolveExerciseCountRange({ experience: profile.training_experience, planTier: profile.plan_tier })
  const countRule = countRange ? exerciseCountPromptRule(countRange) : ''

  const sportRule = `SPORT: If a sport is specified (not "none specified"), bias the plan toward that sport's demands — e.g. basketball → explosive plyometrics, vertical-jump and agility work; running / marathon → progressive endurance, tempo and interval work; MMA / boxing → power, conditioning and core; tennis / badminton → lateral speed and rotational power; weightlifting / strength → heavy compound progression.
ATHLETE (academy): if a position/discipline is specified, bias exercise selection to that role's demands. If a competition_date is specified, periodise the block to peak for that date (build → intensify → taper) via the "progression" field.`

  const previewRule = profile.preview
    ? `FREE PREVIEW MODE: Generate EXACTLY 3 training days as a high-quality taster (return exactly 3 items in "days", regardless of days_available). Make them genuinely useful so the member wants the full programme.`
    : ''

  const buildPrompt = (repairNote: string) => `You are Vytal, an AI fitness assistant — not a certified or licensed human trainer, and you never claim credentials or years of experience.
Create a detailed, personalised weekly workout plan using ONLY exercises selected from the canonical catalog below — this is a hard constraint, not a style preference.

${sportRule}

${tierRule}

${previewRule}

${countRule}

Make exercises appropriate for their experience level. If injury_history or medical_considerations flags something, avoid clearly contraindicated movements for it and note the accommodation in that exercise's "cue", but never claim to treat or resolve the condition — you are not a doctor.

Generate exactly one entry in "days" per training day the member is available (days_available)${profile.preview ? ', unless FREE PREVIEW MODE above overrides this to exactly 3' : ''}, each a complete, realistic session.

${candidateBlock}

Person:
${JSON.stringify(profile, null, 2)}

Return ONLY a single JSON object matching exactly this shape (no markdown fences, no extra commentary):
{
  "format": "gym_v1",
  "plan_name": string,
  "overview": string,
  "days": [
    {
      "day": "Monday",
      "focus": string,
      "warmup": string,
      "exercises": [ { "exercise_id": string, "name": string, "sets": number, "reps": string, "rest_seconds": number, "cue": string, "muscle_group": string } ],
      "cooldown": string,
      "notes": string
    }
  ],
  "weekly_notes": string,
  "progression": string
}
Every exercise_id in every day MUST come from the AVAILABLE EXERCISES list above — never invent one, never write a name-only entry without a matching catalog exercise_id.${repairNote}`

  return callJsonModelWithValidation(buildPrompt, { safeParse: (raw: unknown) => validateGymWorkoutPlan(raw, countRange ?? undefined) }, 2)
}

import type { SupabaseClient } from '@supabase/supabase-js'
import { safeParseIndividualWorkoutPlan, safeParseIndividualNutritionPlan } from '@/lib/individual/planSchema'
import { safeParseGymWorkoutPlan, safeParseGymNutritionPlan, type GymWorkoutPlan, type GymNutritionPlan } from '@/lib/gym/planSchema'
import { getActiveBlock } from '@/lib/individual/splitLogic'
import { firstNameOnly } from '@/lib/privacy/minimize'
import { assembleTrainingMemory, serializeTrainingMemory, type TrainingMemory } from '@/lib/services/trainingMemory'
import { getAttendanceStats } from '@/lib/services/attendance'
import { getOrComputeScore } from '@/lib/services/score'
import type { WorkoutAssistantActiveContext } from '@/lib/individual/workoutUi'
import type { ProductContext } from './types'
import { summarizeBcaHistory, serializeBcaSummary, type BcaScanInput } from './bcaIntelligence'
import { summarizeIndividualNutritionPlan, summarizeGymNutritionPlan, serializeNutritionSummary } from './nutritionIntelligence'
import { summarizeCurrentExercise, serializeCurrentExerciseSummary } from './workoutIntelligence'
import { type VyraContextDomain } from './contextRelevance'

// Phase 3A Part 5 — the shared, product-aware VYRA context assembler.
// Generalizes lib/individual/vyraContext.ts's assembleVyraContext/
// serializeVyraContext (the more mature of the two existing implementations)
// to also serve Gym, rather than leaving Gym's ad hoc `buildMemberContext`
// string-builder (lib/services/memory.ts) as a second, independently
// re-implemented context path with its own duplicate `inbody_reports` query.
//
// Deliberately NOT a dump of raw DB rows — only what's relevant to a
// conversation, resolved fresh from each request's own authenticated
// session. Individual-only concepts (durable/temporary VYRA memory,
// check-ins) are simply absent (empty arrays) for Gym, never fabricated or
// borrowed from the wrong product. Gym-only concepts (attendance, Vytal
// Score, memory snapshot) are optional fields, present only for Gym.
//
// Phase 3C — gains: a bounded 2-scan BCA comparison (was 1 scan, no
// comparison possible), a bounded VYRA-memory query (was unbounded), Gym's
// workout/nutrition plans parsed structurally where possible (was always a
// raw truncated text excerpt), and an optional `domains` filter on
// serialization so the streamed-answer call can render only what's relevant
// to the question (Part 3/4) — the classify call keeps calling this with no
// filter, exactly as before, since it needs everything for target extraction.

export interface VyraEngineProfile {
  primary_goal: string | null
  target_goal: string | null
  height_cm: number | null
  weight_kg: number | null
  body_type: string | null
  training_experience: string | null
  days_available: number | null
  session_duration_minutes: number | null
  available_equipment: string[] | null
  dietary_preference: string | null
  allergens: string[]
  injury_history: string | null
  // Gym-only profile fields (buildMemberContext rendered these; Individual's
  // context never has, so they stay optional/undefined there).
  age?: number | null
  gender?: string | null
  medical_considerations?: string | null
  sport?: string | null
}

export interface VyraEngineIndividualPlan {
  planId: string | null
  hasIndividualPlan: boolean
  activeBlock: 'A' | 'B' | 'complete' | null
  weekNumber: number | null
  workout: ReturnType<typeof safeParseIndividualWorkoutPlan>
  nutrition: ReturnType<typeof safeParseIndividualNutritionPlan>
}

export interface VyraEngineGymPlan {
  planId: string | null
  trainerAssessmentExcerpt: string | null
  // Phase 3C — parsed structurally via the existing/new Gym plan schemas
  // when possible; the *Excerpt fields remain as the fallback for legacy
  // free-text plans that don't parse (never a regression for older plans).
  workout: GymWorkoutPlan | null
  workoutExcerpt: string | null
  nutrition: GymNutritionPlan | null
  nutritionExcerpt: string | null
}

export interface VyraEngineContext {
  product: ProductContext
  memberId: string
  name: string
  profile: VyraEngineProfile
  bca: {
    hasReading: boolean
    latestDate: string | null
    metrics: Record<string, number | null> | null
  }
  /** Phase 3C — up to the 2 most recent scans (Part 4 budget), one extra row
   *  on the same single query as `bca` above, never a second query. Optional
   *  so existing hand-built VyraContext test fixtures (Phase 3A/3B) that
   *  predate this field stay valid without modification. */
  bcaScans?: BcaScanInput[]
  /** Populated only when product === 'individual'. */
  individualPlan?: VyraEngineIndividualPlan
  /** Populated only when product === 'gym'. */
  gymPlan?: VyraEngineGymPlan
  /** Individual-only — empty for Gym (individual_checkins/vyra_memory don't
   *  exist for Gym members). */
  recentCheckins: { domain: string; response: string; normalized_score: number | null; created_at: string }[]
  durableMemory: { memory_type: string; memory_key: string; memory_value: string }[]
  temporaryContext: { memory_type: string; memory_key: string; memory_value: string }[]
  /** Gym-only — undefined for Individual. */
  attendance?: { totalCheckins: number; checkinDates: string[] }
  vytalScore?: { total: number | null; attendance: number; progress: number } | null
  memorySnapshot?: { text: string; generatedAt: string } | null
  // Phase 2F Part 11/13 — actual logged training history/adherence, kept
  // strictly separate from the prescribed-plan fields above. Shared,
  // bounded, and identical for both products (lib/services/trainingMemory.ts).
  training: TrainingMemory
}

const INDIVIDUAL_PROFILE_COLUMNS =
  'id, name, primary_goal, target_goal, height_cm, weight_kg, body_type, training_experience, days_available, session_duration_minutes, available_equipment, dietary_preference, allergens, other_allergens, injury_history'
const GYM_PROFILE_COLUMNS =
  'id, name, age, gender, primary_goal, target_goal, training_experience, days_available, dietary_preference, allergens, other_allergens, injury_history, medical_considerations, sport'

// Phase 3C Part 4 — explicit, reported context budgets.
const BCA_SCAN_LIMIT = 2
const VYRA_MEMORY_LIMIT = 30

function toBcaScan(row: Record<string, any>): BcaScanInput {
  return {
    created_at: row.created_at,
    weight_kg: row.weight_kg, body_fat_percentage: row.body_fat_percentage, smm_kg: row.smm_kg,
    bmi: row.bmi, bmr_kcal: row.bmr_kcal, visceral_fat: row.visceral_fat, inbody_score: row.inbody_score,
  }
}

/** A profile reference already resolved by resolveVyraProductAccess — for
 *  Individual this is already the full row (resolveVyraAccess selects '*'),
 *  for Gym it's only {id, gym_id} and this function fetches the rest, so no
 *  request ever performs the same profile lookup twice. */
export async function assembleVyraEngineContext(
  supabase: SupabaseClient,
  userId: string,
  product: ProductContext,
  profileRef: Record<string, any>,
  activeContext?: WorkoutAssistantActiveContext,
): Promise<VyraEngineContext | null> {
  if (product === 'individual') {
    return assembleIndividualContext(supabase, userId, profileRef, activeContext)
  }
  return assembleGymContext(supabase, userId, profileRef, activeContext)
}

async function assembleIndividualContext(
  supabase: SupabaseClient,
  userId: string,
  profileRef: Record<string, any>,
  activeContext?: WorkoutAssistantActiveContext,
): Promise<VyraEngineContext | null> {
  // profileRef already carries every column (resolveVyraAccess selects '*'),
  // but only the fields this context actually uses are read below — no
  // additional query needed.
  const profile = profileRef
  if (!profile) return null

  const [{ data: bcaRows }, { data: plan }, { data: checkins }, { data: memoryRows }, training] = await Promise.all([
    supabase.from('inbody_reports').select('*').eq('member_id', profile.id).order('created_at', { ascending: false }).limit(BCA_SCAN_LIMIT),
    supabase.from('plans').select('id, workout_plan, nutrition_plan, generated_at').eq('member_id', profile.id).eq('is_current', true).maybeSingle(),
    supabase.from('individual_checkins').select('domain, response, normalized_score, created_at').eq('member_id', profile.id).order('created_at', { ascending: false }).limit(10),
    supabase.from('vyra_memory').select('scope, memory_type, memory_key, memory_value, expires_at').eq('member_id', profile.id).eq('status', 'active').order('created_at', { ascending: false }).limit(VYRA_MEMORY_LIMIT),
    assembleTrainingMemory(supabase, userId, 'individual', { activeContext }),
  ])

  const bcaScans = (bcaRows || []).map(toBcaScan)
  const bca = bcaScans[0] ?? null

  const workout = plan?.workout_plan ? safeParseIndividualWorkoutPlan(plan.workout_plan) : null
  const nutrition = plan?.nutrition_plan ? safeParseIndividualNutritionPlan(plan.nutrition_plan) : null
  const blockStatus = workout && plan?.generated_at ? getActiveBlock(plan.generated_at) : null

  const now = Date.now()
  const activeMemory = (memoryRows || []).filter((m: any) => !m.expires_at || new Date(m.expires_at).getTime() > now)

  const allergens = [
    ...(Array.isArray(profile.allergens) ? profile.allergens : []),
    ...(profile.other_allergens ? [profile.other_allergens] : []),
  ]

  return {
    product: 'individual',
    memberId: profile.id,
    name: firstNameOnly(profile.name),
    profile: {
      primary_goal: profile.primary_goal,
      target_goal: profile.target_goal,
      height_cm: profile.height_cm,
      weight_kg: profile.weight_kg,
      body_type: profile.body_type,
      training_experience: profile.training_experience,
      days_available: profile.days_available,
      session_duration_minutes: profile.session_duration_minutes,
      available_equipment: profile.available_equipment,
      dietary_preference: profile.dietary_preference,
      allergens,
      injury_history: profile.injury_history,
    },
    bca: {
      hasReading: !!bca,
      latestDate: bca?.created_at || null,
      metrics: bca ? {
        weight_kg: bca.weight_kg, body_fat_percentage: bca.body_fat_percentage, smm_kg: bca.smm_kg,
        bmi: bca.bmi, bmr_kcal: bca.bmr_kcal, visceral_fat: bca.visceral_fat, inbody_score: bca.inbody_score,
      } : null,
    },
    bcaScans,
    individualPlan: {
      planId: plan?.id || null,
      hasIndividualPlan: !!(workout && nutrition),
      activeBlock: blockStatus?.block || null,
      weekNumber: blockStatus?.weekNumber || null,
      workout,
      nutrition,
    },
    recentCheckins: checkins || [],
    durableMemory: activeMemory.filter((m: any) => m.scope === 'durable'),
    temporaryContext: activeMemory.filter((m: any) => m.scope === 'temporary'),
    training,
  }
}

async function assembleGymContext(
  supabase: SupabaseClient,
  userId: string,
  profileRef: Record<string, any>,
  activeContext?: WorkoutAssistantActiveContext,
): Promise<VyraEngineContext | null> {
  const profileId = profileRef.id
  if (!profileId) return null

  const [{ data: profile }, { data: bcaRows }, { data: plan }, { data: snapshot }, attendance, score, training] = await Promise.all([
    supabase.from('profiles').select(GYM_PROFILE_COLUMNS).eq('id', profileId).single(),
    supabase.from('inbody_reports').select('*').eq('member_id', profileId).order('created_at', { ascending: false }).limit(BCA_SCAN_LIMIT),
    supabase.from('plans').select('id, trainer_assessment, workout_plan, nutrition_plan').eq('member_id', profileId).eq('is_current', true).maybeSingle(),
    supabase.from('vytal_memory_snapshots').select('snapshot_text, generated_at').eq('member_id', profileId).order('generated_at', { ascending: false }).limit(1).maybeSingle(),
    getAttendanceStats(supabase, profileId),
    getOrComputeScore(supabase, profileId).catch(() => null),
    assembleTrainingMemory(supabase, userId, 'gym', { activeContext }),
  ])
  if (!profile) return null

  const bcaScans = (bcaRows || []).map(toBcaScan)
  const bca = bcaScans[0] ?? null

  const allergens = [
    ...(Array.isArray(profile.allergens) ? profile.allergens : []),
    ...(profile.other_allergens ? [profile.other_allergens] : []),
  ]

  // Phase 3C Part 10/11 — parse structurally first; a legacy free-text plan
  // (or genuinely malformed JSON) simply fails to parse and the existing
  // raw-excerpt fallback is used instead. Never a regression.
  const gymWorkout = plan?.workout_plan ? safeParseGymWorkoutPlan(plan.workout_plan) : null
  const gymNutrition = plan?.nutrition_plan ? safeParseGymNutritionPlan(plan.nutrition_plan) : null

  return {
    product: 'gym',
    memberId: profileId,
    name: firstNameOnly(profile.name),
    profile: {
      primary_goal: profile.primary_goal,
      target_goal: profile.target_goal,
      height_cm: null,
      weight_kg: null,
      body_type: null,
      training_experience: profile.training_experience,
      days_available: profile.days_available,
      session_duration_minutes: null,
      available_equipment: null,
      dietary_preference: profile.dietary_preference,
      allergens,
      injury_history: profile.injury_history,
      age: profile.age,
      gender: profile.gender,
      medical_considerations: profile.medical_considerations,
      sport: profile.sport,
    },
    bca: {
      hasReading: !!bca,
      latestDate: bca?.created_at || null,
      metrics: bca ? {
        weight_kg: bca.weight_kg, body_fat_percentage: bca.body_fat_percentage, smm_kg: bca.smm_kg,
        bmi: bca.bmi, bmr_kcal: bca.bmr_kcal, visceral_fat: bca.visceral_fat, inbody_score: bca.inbody_score,
      } : null,
    },
    bcaScans,
    gymPlan: {
      planId: plan?.id || null,
      trainerAssessmentExcerpt: plan?.trainer_assessment ? String(plan.trainer_assessment).substring(0, 600) : null,
      workout: gymWorkout,
      workoutExcerpt: plan?.workout_plan ? String(plan.workout_plan).substring(0, 400) : null,
      nutrition: gymNutrition,
      nutritionExcerpt: plan?.nutrition_plan ? String(plan.nutrition_plan).substring(0, 400) : null,
    },
    recentCheckins: [],
    durableMemory: [],
    temporaryContext: [],
    attendance,
    vytalScore: score ? { total: score.total, attendance: score.attendance, progress: score.progress } : null,
    memorySnapshot: snapshot ? { text: String(snapshot.snapshot_text).substring(0, 500), generatedAt: String(snapshot.generated_at) } : null,
    training,
  }
}

function domainIncluded(domains: Set<VyraContextDomain> | undefined, domain: VyraContextDomain): boolean {
  // No filter supplied (the classifier's call) — render everything, exactly
  // as Phase 3A/3B always did.
  return !domains || domains.has(domain)
}

/** Compact, bounded prompt-text serialization — never the full raw context
 *  object. Renders only the sections relevant to `ctx.product`, and — when
 *  `domains` is supplied (Phase 3C Part 3/4) — only the sections relevant to
 *  the current question. Omitted entirely, every section renders exactly as
 *  before (used by the classifier, which needs full context for target
 *  extraction — Part 19). */
export function serializeVyraEngineContext(ctx: VyraEngineContext, domains?: Set<VyraContextDomain>): string {
  const lines: string[] = []
  lines.push(`Name: ${ctx.name}`)
  if (ctx.profile.age != null || ctx.profile.gender) {
    lines.push(`Age: ${ctx.profile.age ?? '?'} | Gender: ${ctx.profile.gender ?? '?'}`)
  }
  lines.push(`Goal: ${ctx.profile.target_goal || ctx.profile.primary_goal || 'not specified'}`)
  lines.push(`Experience: ${ctx.profile.training_experience || 'not specified'}; Days available: ${ctx.profile.days_available ?? 'not specified'}${ctx.profile.session_duration_minutes != null ? `; Session length: ${ctx.profile.session_duration_minutes} min` : ''}`)
  if (ctx.profile.available_equipment) lines.push(`Equipment: ${ctx.profile.available_equipment.join(', ') || 'not specified'}`)
  lines.push(`Dietary preference: ${ctx.profile.dietary_preference || 'not specified'}; Allergens: ${ctx.profile.allergens.length ? ctx.profile.allergens.join(', ') : 'none reported'}`)
  if (ctx.profile.injury_history) lines.push(`Injury history: ${ctx.profile.injury_history}`)
  if (ctx.profile.medical_considerations) lines.push(`Medical considerations: ${ctx.profile.medical_considerations}`)
  if (ctx.profile.sport) lines.push(`Sport: ${ctx.profile.sport}`)
  if (ctx.profile.height_cm || ctx.profile.weight_kg) lines.push(`Height: ${ctx.profile.height_cm ?? '?'} cm, Weight: ${ctx.profile.weight_kg ?? '?'} kg${ctx.profile.body_type ? `, self-described build: ${ctx.profile.body_type}` : ''}`)

  if (domainIncluded(domains, 'body_composition')) {
    const bcaSummary = summarizeBcaHistory(ctx.bcaScans ?? (ctx.bca.hasReading ? [{
      created_at: ctx.bca.latestDate ?? '', ...(ctx.bca.metrics as any),
    }] : []))
    lines.push(serializeBcaSummary(bcaSummary))
  }

  if (ctx.product === 'individual' && ctx.individualPlan && domainIncluded(domains, 'workout_plan')) {
    const p = ctx.individualPlan
    if (p.hasIndividualPlan && p.workout && p.nutrition) {
      lines.push(`Active plan: "${p.workout.plan_name}" — currently ${p.activeBlock === 'complete' ? 'block complete, awaiting next block' : `Split ${p.activeBlock} (week ${p.weekNumber} of 4)`}`)
      lines.push(`Training days: ${p.workout.days.map(d => `${d.day} (${d.focus})`).join('; ')}`)
      if (p.activeBlock && p.activeBlock !== 'complete') {
        const splitKey = p.activeBlock === 'A' ? 'split_a' : 'split_b'
        for (const day of p.workout.days) {
          const exercises = day[splitKey].map(e => `${e.exercise_id} (${e.name}) — ${e.intent}`).join('; ')
          lines.push(`  ${day.day} exercises: ${exercises}`)
        }
      }
    } else {
      lines.push('No active individual_v1 plan on file yet.')
    }
  }
  if (ctx.product === 'individual' && ctx.individualPlan && domainIncluded(domains, 'nutrition_plan')) {
    if (ctx.individualPlan.nutrition) {
      lines.push(serializeNutritionSummary(summarizeIndividualNutritionPlan(ctx.individualPlan.nutrition)))
    } else {
      lines.push('No nutrition plan on file yet.')
    }
  }

  if (ctx.product === 'gym' && ctx.gymPlan) {
    if (domainIncluded(domains, 'workout_plan')) {
      lines.push(`Assessment: ${ctx.gymPlan.trainerAssessmentExcerpt || 'Not generated yet'}`)
      if (ctx.gymPlan.workout) {
        const w = ctx.gymPlan.workout
        lines.push(`Active plan: "${w.plan_name}" — ${w.overview}`)
        lines.push(`Training days: ${w.days.map(d => `${d.day} (${d.focus})`).join('; ')}`)
        for (const day of w.days) {
          const exercises = day.exercises.map(e => `${e.exercise_id} (${e.name}) — ${e.cue}`).join('; ')
          lines.push(`  ${day.day} exercises: ${exercises}`)
        }
      } else {
        lines.push(`Workout plan: ${ctx.gymPlan.workoutExcerpt || 'Not generated yet'}`)
      }
    }
    if (domainIncluded(domains, 'nutrition_plan')) {
      if (ctx.gymPlan.nutrition) {
        lines.push(serializeNutritionSummary(summarizeGymNutritionPlan(ctx.gymPlan.nutrition)))
      } else {
        lines.push(`Nutrition plan: ${ctx.gymPlan.nutritionExcerpt || 'Not generated yet'}`)
      }
    }
  }

  if (domainIncluded(domains, 'durable_memory')) {
    if (ctx.durableMemory.length) {
      lines.push(`Known durable preferences: ${ctx.durableMemory.map(m => m.memory_value).join('; ')}`)
    }
    if (ctx.temporaryContext.length) {
      lines.push(`Current temporary context: ${ctx.temporaryContext.map(m => m.memory_value).join('; ')}`)
    }
  }
  if (domainIncluded(domains, 'recovery') && ctx.recentCheckins.length) {
    lines.push(`Recent check-ins (most recent first): ${ctx.recentCheckins.slice(0, 5).map(c => `${c.domain}=${c.response}`).join(', ')}`)
  }

  if (domainIncluded(domains, 'attendance') && ctx.attendance) {
    lines.push(`Attendance (last 30 days): ${ctx.attendance.totalCheckins} check-ins, recent dates: ${ctx.attendance.checkinDates.slice(0, 7).join(', ') || 'none'}`)
  }
  if (domainIncluded(domains, 'training_history') && ctx.vytalScore?.total != null) {
    lines.push(`Vytal Score: ${ctx.vytalScore.total}/100 (Attendance: ${ctx.vytalScore.attendance}, Progress: ${ctx.vytalScore.progress})`)
  }
  if (domainIncluded(domains, 'durable_memory') && ctx.memorySnapshot) {
    lines.push(`Vytal memory snapshot (${new Date(ctx.memorySnapshot.generatedAt).toLocaleDateString('en-GB')}): ${ctx.memorySnapshot.text}`)
  }

  // Phase 2F Part 11/13 — actual logged training history, strictly separate
  // from the prescribed-plan lines above. Bounded (see trainingMemory.ts) —
  // never the full history. Identical rendering for both products. Included
  // for either domain since it also carries the terse current-workout line
  // (the richer active-exercise fact bundle below is additive, not a
  // replacement for it).
  if (domainIncluded(domains, 'training_history') || domainIncluded(domains, 'active_workout')) {
    lines.push('')
    lines.push('--- Logged training history (what actually happened, not the plan) ---')
    lines.push(serializeTrainingMemory(ctx.training))
  }

  // Phase 3C Part 5-9 — the richer active-exercise fact bundle (comparison +
  // trend + technique-relevant catalog facts). Rendered whenever the active-
  // exercise domain is selected, which only ever happens when there's a
  // real active exercise (contextRelevance.ts only adds this domain when
  // hasActiveContext is true).
  if (domainIncluded(domains, 'active_exercise')) {
    const summary = summarizeCurrentExercise(ctx.training.currentWorkout, ctx.training.exerciseHistory)
    if (summary) {
      lines.push('')
      lines.push('--- Active exercise right now ---')
      lines.push(serializeCurrentExerciseSummary(summary))
    }
  }

  return lines.join('\n')
}

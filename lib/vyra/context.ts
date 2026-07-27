import type { SupabaseClient } from '@supabase/supabase-js'
import { safeParseIndividualWorkoutPlan, safeParseIndividualNutritionPlan } from '@/lib/individual/planSchema'
import { getActiveBlock } from '@/lib/individual/splitLogic'
import { firstNameOnly } from '@/lib/privacy/minimize'
import { assembleTrainingMemory, serializeTrainingMemory, type TrainingMemory } from '@/lib/services/trainingMemory'
import { getAttendanceStats } from '@/lib/services/attendance'
import { getOrComputeScore } from '@/lib/services/score'
import type { WorkoutAssistantActiveContext } from '@/lib/individual/workoutUi'
import type { ProductContext } from './types'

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
  workoutExcerpt: string | null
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
  vytalScore?: { total: number; attendance: number; progress: number } | null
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

  const [{ data: bca }, { data: plan }, { data: checkins }, { data: memoryRows }, training] = await Promise.all([
    supabase.from('inbody_reports').select('*').eq('member_id', profile.id).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    supabase.from('plans').select('id, workout_plan, nutrition_plan, generated_at').eq('member_id', profile.id).eq('is_current', true).maybeSingle(),
    supabase.from('individual_checkins').select('domain, response, normalized_score, created_at').eq('member_id', profile.id).order('created_at', { ascending: false }).limit(10),
    supabase.from('vyra_memory').select('scope, memory_type, memory_key, memory_value, expires_at').eq('member_id', profile.id).eq('status', 'active'),
    assembleTrainingMemory(supabase, userId, 'individual', { activeContext }),
  ])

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

  const [{ data: profile }, { data: bca }, { data: plan }, { data: snapshot }, attendance, score, training] = await Promise.all([
    supabase.from('profiles').select(GYM_PROFILE_COLUMNS).eq('id', profileId).single(),
    supabase.from('inbody_reports').select('*').eq('member_id', profileId).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    supabase.from('plans').select('id, trainer_assessment, workout_plan, nutrition_plan').eq('member_id', profileId).eq('is_current', true).maybeSingle(),
    supabase.from('vytal_memory_snapshots').select('snapshot_text, generated_at').eq('member_id', profileId).order('generated_at', { ascending: false }).limit(1).maybeSingle(),
    getAttendanceStats(supabase, profileId),
    getOrComputeScore(supabase, profileId).catch(() => null),
    assembleTrainingMemory(supabase, userId, 'gym', { activeContext }),
  ])
  if (!profile) return null

  const allergens = [
    ...(Array.isArray(profile.allergens) ? profile.allergens : []),
    ...(profile.other_allergens ? [profile.other_allergens] : []),
  ]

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
    gymPlan: {
      planId: plan?.id || null,
      trainerAssessmentExcerpt: plan?.trainer_assessment ? String(plan.trainer_assessment).substring(0, 600) : null,
      workoutExcerpt: plan?.workout_plan ? String(plan.workout_plan).substring(0, 400) : null,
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

/** Compact, bounded prompt-text serialization — never the full raw context
 *  object. Renders only the sections relevant to `ctx.product`. */
export function serializeVyraEngineContext(ctx: VyraEngineContext): string {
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

  if (ctx.bca.hasReading) {
    lines.push(`Latest BCA (${ctx.bca.latestDate}): ${JSON.stringify(ctx.bca.metrics)}`)
  } else {
    lines.push('No BCA on file — never invent measured body composition values.')
  }

  if (ctx.product === 'individual' && ctx.individualPlan) {
    const p = ctx.individualPlan
    if (p.hasIndividualPlan && p.workout && p.nutrition) {
      lines.push(`Active plan: "${p.workout.plan_name}" — currently ${p.activeBlock === 'complete' ? 'block complete, awaiting next block' : `Split ${p.activeBlock} (week ${p.weekNumber} of 4)`}`)
      lines.push(`Training days: ${p.workout.days.map(d => `${d.day} (${d.focus})`).join('; ')}`)
      if (p.activeBlock && p.activeBlock !== 'complete') {
        const splitKey = p.activeBlock === 'A' ? 'split_a' : 'split_b'
        for (const day of p.workout.days) {
          const exercises = day[splitKey].map(e => `${e.exercise_id} (${e.name})`).join(', ')
          lines.push(`  ${day.day} exercises: ${exercises}`)
        }
      }
      lines.push(`Nutrition target: ${p.nutrition.daily_calories_target} kcal, ${p.nutrition.overview}`)
    } else {
      lines.push('No active individual_v1 plan on file yet.')
    }
  }

  if (ctx.product === 'gym' && ctx.gymPlan) {
    const p = ctx.gymPlan
    lines.push(`Assessment: ${p.trainerAssessmentExcerpt || 'Not generated yet'}`)
    lines.push(`Workout plan: ${p.workoutExcerpt || 'Not generated yet'}`)
    lines.push(`Nutrition plan: ${p.nutritionExcerpt || 'Not generated yet'}`)
  }

  if (ctx.durableMemory.length) {
    lines.push(`Known durable preferences: ${ctx.durableMemory.map(m => m.memory_value).join('; ')}`)
  }
  if (ctx.temporaryContext.length) {
    lines.push(`Current temporary context: ${ctx.temporaryContext.map(m => m.memory_value).join('; ')}`)
  }
  if (ctx.recentCheckins.length) {
    lines.push(`Recent check-ins (most recent first): ${ctx.recentCheckins.slice(0, 5).map(c => `${c.domain}=${c.response}`).join(', ')}`)
  }

  if (ctx.attendance) {
    lines.push(`Attendance (last 30 days): ${ctx.attendance.totalCheckins} check-ins, recent dates: ${ctx.attendance.checkinDates.slice(0, 7).join(', ') || 'none'}`)
  }
  if (ctx.vytalScore) {
    lines.push(`Vytal Score: ${ctx.vytalScore.total}/100 (Attendance: ${ctx.vytalScore.attendance}, Progress: ${ctx.vytalScore.progress})`)
  }
  if (ctx.memorySnapshot) {
    lines.push(`Vytal memory snapshot (${new Date(ctx.memorySnapshot.generatedAt).toLocaleDateString('en-GB')}): ${ctx.memorySnapshot.text}`)
  }

  // Phase 2F Part 11/13 — actual logged training history, strictly separate
  // from the prescribed-plan lines above. Bounded (see trainingMemory.ts) —
  // never the full history. Identical rendering for both products.
  lines.push('')
  lines.push('--- Logged training history (what actually happened, not the plan) ---')
  lines.push(serializeTrainingMemory(ctx.training))

  return lines.join('\n')
}

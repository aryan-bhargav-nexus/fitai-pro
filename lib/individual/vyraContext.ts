import type { SupabaseClient } from '@supabase/supabase-js'
import { safeParseIndividualWorkoutPlan, safeParseIndividualNutritionPlan } from './planSchema'
import { getActiveBlock } from './splitLogic'
import { firstNameOnly } from '@/lib/privacy/minimize'
import { assembleTrainingMemory, serializeTrainingMemory, type TrainingMemory } from '@/lib/services/trainingMemory'
import type { WorkoutAssistantActiveContext } from './workoutUi'

// VYRA's controlled context assembler (Phase 4, Part 5). Deliberately NOT a
// dump of everything Vytal knows about a person — only what's relevant to a
// conversation, resolved fresh from each request's own authenticated
// session (never from a client-supplied member id, per Phase 4 Part 24).
// Every field here is either a genuine fact (Profile), a measured reading
// (BCA), the person's own active plan, or something they explicitly told
// VYRA (memory) — never a fabricated observation.

export interface VyraContext {
  memberId: string
  name: string
  profile: {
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
  }
  bca: {
    hasReading: boolean
    latestDate: string | null
    metrics: Record<string, number | null> | null
  }
  plan: {
    planId: string | null
    hasIndividualPlan: boolean
    activeBlock: 'A' | 'B' | 'complete' | null
    weekNumber: number | null
    workout: ReturnType<typeof safeParseIndividualWorkoutPlan>
    nutrition: ReturnType<typeof safeParseIndividualNutritionPlan>
  }
  recentCheckins: { domain: string; response: string; normalized_score: number | null; created_at: string }[]
  durableMemory: { memory_type: string; memory_key: string; memory_value: string }[]
  temporaryContext: { memory_type: string; memory_key: string; memory_value: string }[]
  // Phase 2F Part 11/13 — actual logged training history/adherence, kept
  // strictly separate from `plan` above (which is only the PRESCRIBED plan
  // JSON, never what was actually performed). Always present but empty when
  // there's no history yet; undefined only signals "not requested."
  training: TrainingMemory
}

export async function assembleVyraContext(
  supabase: SupabaseClient,
  userId: string,
  activeContext?: WorkoutAssistantActiveContext,
): Promise<VyraContext | null> {
  // Phase 6.6: scoped to the Individual-audience row specifically — a
  // dual-context person whose primary identity is Gym must still get VYRA
  // grounded in their real Individual data, never an ambiguous default.
  const { data: profile } = await supabase
    .from('profiles')
    .select('id, name, primary_goal, target_goal, height_cm, weight_kg, body_type, training_experience, days_available, session_duration_minutes, available_equipment, dietary_preference, allergens, other_allergens, injury_history')
    .eq('user_id', userId)
    .eq('audience', 'individual')
    .single()

  if (!profile) return null

  const [{ data: bca }, { data: plan }, { data: checkins }, { data: memoryRows }, training] = await Promise.all([
    supabase.from('inbody_reports').select('*').eq('member_id', profile.id).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    supabase.from('plans').select('id, workout_plan, nutrition_plan, generated_at').eq('member_id', profile.id).eq('is_current', true).maybeSingle(),
    supabase.from('individual_checkins').select('domain, response, normalized_score, created_at').eq('member_id', profile.id).order('created_at', { ascending: false }).limit(10),
    supabase.from('vyra_memory').select('scope, memory_type, memory_key, memory_value, expires_at').eq('member_id', profile.id).eq('status', 'active'),
    // Server-verified independently inside assembleTrainingMemory ->
    // getWorkoutSession — activeContext.sessionId is never trusted just
    // because the client sent it (Part 3).
    assembleTrainingMemory(supabase, userId, 'individual', { activeContext }),
  ])

  const workout = plan?.workout_plan ? safeParseIndividualWorkoutPlan(plan.workout_plan) : null
  const nutrition = plan?.nutrition_plan ? safeParseIndividualNutritionPlan(plan.nutrition_plan) : null
  const blockStatus = workout && plan?.generated_at ? getActiveBlock(plan.generated_at) : null

  const now = Date.now()
  const activeMemory = (memoryRows || []).filter(m => !m.expires_at || new Date(m.expires_at).getTime() > now)

  const allergens = [
    ...(Array.isArray(profile.allergens) ? profile.allergens : []),
    ...(profile.other_allergens ? [profile.other_allergens] : []),
  ]

  return {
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
    plan: {
      planId: plan?.id || null,
      hasIndividualPlan: !!(workout && nutrition),
      activeBlock: blockStatus?.block || null,
      weekNumber: blockStatus?.weekNumber || null,
      workout,
      nutrition,
    },
    recentCheckins: checkins || [],
    durableMemory: activeMemory.filter(m => m.scope === 'durable'),
    temporaryContext: activeMemory.filter(m => m.scope === 'temporary'),
    training,
  }
}

/** Compact, bounded prompt-text serialization — never the full raw context object. */
export function serializeVyraContext(ctx: VyraContext): string {
  const lines: string[] = []
  lines.push(`Name: ${ctx.name}`)
  lines.push(`Goal: ${ctx.profile.target_goal || ctx.profile.primary_goal || 'not specified'}`)
  lines.push(`Experience: ${ctx.profile.training_experience || 'not specified'}; Days available: ${ctx.profile.days_available ?? 'not specified'}; Session length: ${ctx.profile.session_duration_minutes ?? 'not specified'} min`)
  lines.push(`Equipment: ${ctx.profile.available_equipment?.join(', ') || 'not specified'}`)
  lines.push(`Dietary preference: ${ctx.profile.dietary_preference || 'not specified'}; Allergens: ${ctx.profile.allergens.length ? ctx.profile.allergens.join(', ') : 'none reported'}`)
  if (ctx.profile.injury_history) lines.push(`Injury history: ${ctx.profile.injury_history}`)
  if (ctx.profile.height_cm || ctx.profile.weight_kg) lines.push(`Height: ${ctx.profile.height_cm ?? '?'} cm, Weight: ${ctx.profile.weight_kg ?? '?'} kg${ctx.profile.body_type ? `, self-described build: ${ctx.profile.body_type}` : ''}`)

  if (ctx.bca.hasReading) {
    lines.push(`Latest BCA (${ctx.bca.latestDate}): ${JSON.stringify(ctx.bca.metrics)}`)
  } else {
    lines.push('No BCA on file — never invent measured body composition values.')
  }

  if (ctx.plan.hasIndividualPlan && ctx.plan.workout && ctx.plan.nutrition) {
    lines.push(`Active plan: "${ctx.plan.workout.plan_name}" — currently ${ctx.plan.activeBlock === 'complete' ? 'block complete, awaiting next block' : `Split ${ctx.plan.activeBlock} (week ${ctx.plan.weekNumber} of 4)`}`)
    lines.push(`Training days: ${ctx.plan.workout.days.map(d => `${d.day} (${d.focus})`).join('; ')}`)
    if (ctx.plan.activeBlock && ctx.plan.activeBlock !== 'complete') {
      const splitKey = ctx.plan.activeBlock === 'A' ? 'split_a' : 'split_b'
      for (const day of ctx.plan.workout.days) {
        const exercises = day[splitKey].map(e => `${e.exercise_id} (${e.name})`).join(', ')
        lines.push(`  ${day.day} exercises: ${exercises}`)
      }
    }
    lines.push(`Nutrition target: ${ctx.plan.nutrition.daily_calories_target} kcal, ${ctx.plan.nutrition.overview}`)
  } else {
    lines.push('No active individual_v1 plan on file yet.')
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

  // Phase 2F Part 11/13 — actual logged training history, strictly separate
  // from the prescribed-plan lines above. Bounded (see trainingMemory.ts) —
  // never the full history.
  lines.push('')
  lines.push('--- Logged training history (what actually happened, not the plan) ---')
  lines.push(serializeTrainingMemory(ctx.training))

  return lines.join('\n')
}

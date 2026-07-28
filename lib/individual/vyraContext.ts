import type { SupabaseClient } from '@supabase/supabase-js'
import type { safeParseIndividualWorkoutPlan, safeParseIndividualNutritionPlan } from './planSchema'
import type { TrainingMemory } from '@/lib/services/trainingMemory'
import type { WorkoutAssistantActiveContext } from './workoutUi'
import { assembleVyraEngineContext, serializeVyraEngineContext } from '@/lib/vyra/context'
import type { BcaScanInput } from '@/lib/vyra/bcaIntelligence'
import type { VyraContextDomain } from '@/lib/vyra/contextRelevance'

// VYRA's controlled context assembler (Phase 4, Part 5). Deliberately NOT a
// dump of everything Vytal knows about a person — only what's relevant to a
// conversation, resolved fresh from each request's own authenticated
// session (never from a client-supplied member id, per Phase 4 Part 24).
// Every field here is either a genuine fact (Profile), a measured reading
// (BCA), the person's own active plan, or something they explicitly told
// VYRA (memory) — never a fabricated observation.
//
// Phase 3A — this is now a thin delegating wrapper over the shared
// lib/vyra/context.ts engine (generalized to also serve Gym). The public
// shape (`VyraContext`, `assembleVyraContext`, `serializeVyraContext`) is
// unchanged so every existing caller (vyraIntent.ts, vyraMutations.ts,
// apply-mutation/route.ts, and every VYRA test) needs no changes.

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
  /** Phase 3C Part 12 — up to the 2 most recent scans, for a deterministic
   *  scan-to-scan comparison. Optional so pre-Phase-3C hand-built VyraContext
   *  test fixtures (vyraWorkoutMutation.test.ts etc.) stay valid unchanged. */
  bcaScans?: BcaScanInput[]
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
  // Perf — a caller that already resolved this exact row (e.g. the chat
  // route's resolveVyraProductAccess, one line earlier) can pass it through
  // instead of this function re-querying it. Optional and defaults to the
  // original self-fetching behavior, so every other/future caller (or a
  // caller with a differently-scoped profile read) is completely unaffected.
  profileRef?: Record<string, any>,
): Promise<VyraContext | null> {
  // Phase 6.6: scoped to the Individual-audience row specifically — a
  // dual-context person whose primary identity is Gym must still get VYRA
  // grounded in their real Individual data, never an ambiguous default.
  //
  // Deliberately NOT routed through resolveVyraProductAccess/resolveVyraAccess
  // here — this function's contract has always been "resolve context for
  // this audience," independent of entitlement (the route that's currently
  // the only caller already checks entitlement separately, before calling
  // this). Re-deriving via the entitlement-checking resolver would silently
  // change this function's behavior for any future caller that doesn't want
  // that coupling (e.g. an entitlement-agnostic read, mirroring how
  // /api/vyra/memory intentionally reads without an entitlement gate).
  const profile = profileRef ?? (await supabase
    .from('profiles')
    .select('*')
    .eq('user_id', userId)
    .eq('audience', 'individual')
    .single()).data
  if (!profile) return null

  const engineCtx = await assembleVyraEngineContext(supabase, userId, 'individual', profile, activeContext)
  if (!engineCtx || !engineCtx.individualPlan) return null

  return {
    memberId: engineCtx.memberId,
    name: engineCtx.name,
    profile: engineCtx.profile,
    bca: engineCtx.bca,
    bcaScans: engineCtx.bcaScans,
    plan: engineCtx.individualPlan,
    recentCheckins: engineCtx.recentCheckins,
    durableMemory: engineCtx.durableMemory,
    temporaryContext: engineCtx.temporaryContext,
    training: engineCtx.training,
  }
}

/** Compact, bounded prompt-text serialization — never the full raw context
 *  object. `domains`, when supplied (Phase 3C Part 3/4), renders only the
 *  sections relevant to the current question — omitted (the classify call's
 *  usage), everything renders exactly as before. */
export function serializeVyraContext(ctx: VyraContext, domains?: Set<VyraContextDomain>): string {
  return serializeVyraEngineContext({
    product: 'individual',
    memberId: ctx.memberId,
    name: ctx.name,
    profile: ctx.profile,
    bca: ctx.bca,
    bcaScans: ctx.bcaScans,
    individualPlan: ctx.plan,
    recentCheckins: ctx.recentCheckins,
    durableMemory: ctx.durableMemory,
    temporaryContext: ctx.temporaryContext,
    training: ctx.training,
  }, domains)
}

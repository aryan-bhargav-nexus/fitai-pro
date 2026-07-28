import type { SupabaseClient } from '@supabase/supabase-js'
import { getVyraCapabilities } from '@/lib/vyra/capabilities'
import { emitMemberEvent } from '@/lib/services/events'
import { getActionDefinition } from './registry'
import type { VyraActionRequest, VyraActionResult } from './types'
import {
  applyWorkoutMutation, applyNutritionMutation, applyMealReplacementMutation, applyRecurringConstraintAndRemember,
} from '@/lib/individual/vyraMutations'

// Phase 3D — the one place a VYRA action request is actually dispatched.
// UNDERSTAND REQUEST -> CHECK CAPABILITY -> CHECK REQUIRED DATA (payload
// shape is already Zod-validated by the caller, app/api/vyra/apply-mutation)
// -> CLAIM ACTION LOCK (Phase 3D.1 — the atomic concurrency boundary) ->
// EXECUTE THROUGH CONTROLLED TOOL (the existing, unchanged applyXMutation
// functions) -> VERIFY RESULT -> EVENT/AUDIT -> RESULT. The model never
// reaches any of this directly — it only ever produced the proposal that a
// human already confirmed (Part 6/7).

function idempotencyKeyFor(actionId: string): string {
  return `vyra_action:${actionId}`
}

/**
 * Reuses the existing member_events.idempotency_key unique index (Part 10 —
 * "inspect whether an existing... identifier can solve this" before adding a
 * table). Kept as the authority on "did this actionId's mutation actually
 * complete" — the lock claim below (Phase 3D.1) is what closes the
 * concurrency race; this remains a useful completed-action lookup on top of
 * it, and is what emitMemberEvent's own idempotency-key dedup ultimately
 * rests on.
 */
async function alreadyApplied(supabase: SupabaseClient, actionId: string): Promise<boolean> {
  const { data } = await supabase
    .from('member_events')
    .select('id')
    .eq('idempotency_key', idempotencyKeyFor(actionId))
    .maybeSingle()
  return !!data
}

type LockClaim =
  | { outcome: 'claimed' }
  | { outcome: 'completed' }
  | { outcome: 'in_progress' }
  | { outcome: 'foreign' }
  | { outcome: 'error'; error: string }

/**
 * Phase 3D.1 — the actual concurrency boundary. Before this, "has this
 * actionId already run" was a SELECT-then-act against member_events, which
 * left a narrow window for two genuinely simultaneous confirms of the same
 * actionId to both pass the check before either had written (see the Phase
 * 3D final report's disclosed residual race, Part 33). The INSERT here is
 * atomic at the database level (vyra_action_locks.action_id is a primary
 * key, supabase/phase3d1-vyra-action-locks.sql) — Postgres itself guarantees
 * at most one caller ever wins it, no matter how close together two requests
 * arrive.
 */
async function claimActionLock(supabase: SupabaseClient, actionId: string, memberId: string): Promise<LockClaim> {
  // .select().single() matters here, not just style: a bare .insert()
  // awaited directly reports a batch/upsert-style result on some clients
  // rather than a single-row 23505, and this specific INSERT is the one
  // place in the whole flow that MUST see that conflict to do its job.
  const { error: claimError } = await supabase
    .from('vyra_action_locks')
    .insert({ action_id: actionId, member_id: memberId })
    .select('action_id')
    .single()

  if (!claimError) return { outcome: 'claimed' }
  if (claimError.code !== '23505') {
    return { outcome: 'error', error: 'Could not process this change. Please try again.' }
  }

  // Someone already holds this actionId. Find out who, and whether their
  // attempt actually finished, before this request says anything about
  // success — never assume a lock's mere existence means completion (that
  // would misreport a genuinely-in-progress or crashed attempt as done).
  const { data: existingLock } = await supabase
    .from('vyra_action_locks')
    .select('member_id')
    .eq('action_id', actionId)
    .maybeSingle()

  // Never treat another member's action_id as this member's own success
  // (Part 6) — action ids are server-generated and opaque, but a request
  // that somehow presents one it doesn't own must get a hard failure, not a
  // false-positive "already applied".
  if (!existingLock || existingLock.member_id !== memberId) return { outcome: 'foreign' }

  return (await alreadyApplied(supabase, actionId)) ? { outcome: 'completed' } : { outcome: 'in_progress' }
}

export async function executeVyraAction(
  supabase: SupabaseClient,
  request: VyraActionRequest,
  gymId: string | null,
): Promise<VyraActionResult> {
  const definition = getActionDefinition(request.actionType)
  if (!definition) {
    return { success: false, actionType: request.actionType, error: 'Unknown action type.' }
  }

  // Server-authoritative product/capability gate (Part 5/25/28) — a real
  // runtime check, independent of (and in addition to) the fact that Gym's
  // routes never reach this module at all. This is what makes "Gym denied
  // workout mutation" directly unit-testable rather than only true by
  // absence of an import. Deliberately checked BEFORE the lock claim below:
  // a rejected request must never consume an actionId (Phase 3D.1).
  if (definition.allowedProduct !== request.product) {
    return { success: false, actionType: request.actionType, error: 'This action is not available for this product.' }
  }
  const capabilities = getVyraCapabilities(request.product)
  if (!capabilities[definition.requiredCapability]) {
    return { success: false, actionType: request.actionType, error: 'This action is not available.' }
  }

  const claim = await claimActionLock(supabase, request.actionId, request.memberId)
  switch (claim.outcome) {
    case 'completed':
      return { success: true, actionType: request.actionType, alreadyApplied: true, summary: 'This change was already applied.' }
    case 'in_progress':
      return {
        success: false, actionType: request.actionType, inProgress: true,
        error: 'This change is still being processed. Please wait a moment and refresh before trying again.',
      }
    case 'foreign':
      return { success: false, actionType: request.actionType, error: 'This action could not be processed.' }
    case 'error':
      return { success: false, actionType: request.actionType, error: claim.error }
    case 'claimed':
      break
  }

  let result: { ok: boolean; error?: string; memorySaved?: boolean; warning?: string }

  switch (request.actionType) {
    case 'workout.replace_exercise':
      result = await applyWorkoutMutation(supabase, request.memberId, request.planId, request.proposal)
      break
    case 'nutrition.replace_meal_item':
      result = await applyNutritionMutation(supabase, request.memberId, request.planId, request.proposal, request.allergens)
      break
    case 'nutrition.replace_meal':
      result = await applyMealReplacementMutation(supabase, request.memberId, request.planId, request.proposal, request.allergens)
      break
    case 'nutrition.add_recurring_constraint': {
      const r = await applyRecurringConstraintAndRemember(supabase, request.memberId, request.planId, request.proposal, request.allergens, request.memory)
      result = { ok: r.ok, error: r.error, memorySaved: r.memorySaved, warning: r.warning }
      break
    }
  }

  if (!result.ok) {
    // Release the claim (Phase 3D.1) so a legitimate retry with this same
    // actionId — e.g. after "your plan was updated elsewhere, please
    // refresh and try again" — is never permanently blocked by a failed
    // attempt. Only a *successful* mutation earns a permanent lock.
    await supabase.from('vyra_action_locks').delete().eq('action_id', request.actionId)
    return { success: false, actionType: request.actionType, error: result.error }
  }

  // Audit/event wiring (Part 21) — VYRA mutations previously never emitted
  // any member_events row at all. `plan.edited` already exists and already
  // has a valid change_source for AI-driven edits ('ai_recommendation',
  // already used by createPlanVersion for the same writes) — reused rather
  // than inventing a parallel event type. The idempotency-key override IS
  // the durable half of Part 10's protection: even in the narrow race this
  // pre-check can miss, a genuinely duplicate emit here is a no-op (see
  // emitMemberEvent's 23505 handling), so the audit trail itself is never
  // doubled even if the plan write briefly was.
  await emitMemberEvent(supabase, {
    eventType: 'plan.edited',
    memberId: request.memberId,
    gymId,
    payload: {
      plan_id: request.planId,
      previous_version_id: null,
      new_version_id: null,
      change_source: 'ai_recommendation',
      action_id: request.actionId,
    },
    actorType: 'ai',
    source: 'vyra-mutation',
    idempotencyKey: idempotencyKeyFor(request.actionId),
  })

  return {
    success: true,
    actionType: request.actionType,
    summary: 'Change applied.',
    memorySaved: result.memorySaved,
    warning: result.warning,
  }
}

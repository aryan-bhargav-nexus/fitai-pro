// Shared route-layer glue for app/api/workouts/**. Not a route itself (an
// underscore-prefixed file inside app/ is excluded from Next.js routing) —
// exists so each thin route file doesn't repeat the same auth/error-mapping
// boilerplate (Part 19: business rules live once, in lib/services/workout.ts;
// this is just wiring).
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { logError } from '@/lib/error-logger'
import type { WorkoutErrorCode, WorkoutContext } from '@/lib/services/workout'

export async function requireUser() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return { supabase, user }
}

// Phase 2E Part 3 — the ONLY place a request-supplied context value is ever
// read. Deliberately a closed two-value allowlist: anything else (missing,
// malformed, or an attempted injection of some other string) silently
// resolves to 'individual' — the pre-Phase-2E default every existing
// Individual call site already relies on implicitly. This value is NEVER
// itself authorization; it only tells lib/services/workout.ts's
// resolveWorkoutMemberContext WHICH of the caller's own profiles (already
// scoped to auth.uid() server-side) to resolve.
export function resolveContextParam(raw: unknown): WorkoutContext {
  return raw === 'gym' ? 'gym' : 'individual'
}

// Part 20 — never expose internal database details. Most WorkoutError
// messages below are already safe, hand-written strings from the service
// layer (never a raw Postgres error) and pass straight through. INVALID_EXERCISE
// is the one deliberate exception (Phase 5, Workout Reliability Part 8): its
// service-layer message names the internal catalog concept directly (`Exercise
// "x" is not in the exercise catalog`) — accurate for logs/tests, but a
// confusing, unactionable string for a member mid-workout. The technical
// detail is preserved server-side (logError below); the member gets a plain,
// actionable message instead. This should be rare in practice — generation-time
// validation (validateGymWorkoutPlan / validateIndividualWorkoutPlan) already
// rejects an invented exercise_id before a plan is ever stored — so reaching
// this path at workout-start means a plan predating that validation, which is
// exactly the "existing/legacy plan" case Part 3 asks to handle gracefully.
const USER_SAFE_MESSAGE_BY_CODE: Partial<Record<WorkoutErrorCode, string>> = {
  INVALID_EXERCISE: "We couldn't prepare this workout. Please refresh your plan, or regenerate it if the issue continues.",
}

const STATUS_BY_CODE: Record<WorkoutErrorCode, number> = {
  UNAUTHORIZED: 403,
  NO_WORKOUT_PLAN: 400,
  INVALID_DAY: 400,
  INVALID_EXERCISE: 422,
  NO_WORKOUT_FOUND: 404,
  SESSION_NOT_FOUND: 404,
  SESSION_NOT_ACTIVE: 409,
  EXERCISE_NOT_FOUND: 404,
  SET_NOT_FOUND: 404,
  INVALID_MODALITY_DATA: 400,
  LEGACY_GYM_PLAN: 409,
  DB_ERROR: 500,
}

export function workoutErrorResponse(result: { code: WorkoutErrorCode; message: string }) {
  const safeMessage = USER_SAFE_MESSAGE_BY_CODE[result.code]
  if (safeMessage) {
    // Fire-and-forget — the detailed reason (which exercise_id, which plan)
    // is genuinely useful for debugging a stale/legacy plan, but must never
    // block or fail the response the member is waiting on.
    logError('workouts:userSafeError', new Error(result.message), { severity: 'warning', context: { code: result.code } }).catch(() => {})
  }
  return NextResponse.json({ error: safeMessage ?? result.message, code: result.code }, { status: STATUS_BY_CODE[result.code] ?? 500 })
}

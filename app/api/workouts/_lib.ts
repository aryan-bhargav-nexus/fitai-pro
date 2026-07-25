// Shared route-layer glue for app/api/workouts/**. Not a route itself (an
// underscore-prefixed file inside app/ is excluded from Next.js routing) —
// exists so each thin route file doesn't repeat the same auth/error-mapping
// boilerplate (Part 19: business rules live once, in lib/services/workout.ts;
// this is just wiring).
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import type { WorkoutErrorCode } from '@/lib/services/workout'

export async function requireUser() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return { supabase, user }
}

// Part 20 — never expose internal database details. Every WorkoutError
// message below is already a safe, hand-written string from the service
// layer (never a raw Postgres error), so it's fine to pass straight through.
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
  DB_ERROR: 500,
}

export function workoutErrorResponse(result: { code: WorkoutErrorCode; message: string }) {
  return NextResponse.json({ error: result.message, code: result.code }, { status: STATUS_BY_CODE[result.code] ?? 500 })
}

import { NextResponse } from 'next/server'
import { logError } from '@/lib/error-logger'
import { getWorkoutSession } from '@/lib/services/workout'
import { requireUser, workoutErrorResponse, resolveContextParam } from '../_lib'

// Part 16 — one historical (or active) workout with its exercise snapshots
// and performed sets. Powers the History screen later.
export async function GET(req: Request, { params }: { params: { sessionId: string } }) {
  try {
    const { supabase, user } = await requireUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const context = resolveContextParam(new URL(req.url).searchParams.get('context'))
    const result = await getWorkoutSession(supabase, user.id, context, params.sessionId)
    if (!result.ok) return workoutErrorResponse(result)
    return NextResponse.json({ success: true, workout: result.data })
  } catch (e) {
    await logError('workouts:get', e, { severity: 'error' })
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

import { NextResponse } from 'next/server'
import { logError } from '@/lib/error-logger'
import { getWorkoutSession } from '@/lib/services/workout'
import { requireUser, workoutErrorResponse } from '../_lib'

// Part 16 — one historical (or active) workout with its exercise snapshots
// and performed sets. Powers the History screen later.
export async function GET(_req: Request, { params }: { params: { sessionId: string } }) {
  try {
    const { supabase, user } = await requireUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const result = await getWorkoutSession(supabase, user.id, params.sessionId)
    if (!result.ok) return workoutErrorResponse(result)
    return NextResponse.json({ success: true, workout: result.data })
  } catch (e) {
    await logError('workouts:get', e, { severity: 'error' })
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

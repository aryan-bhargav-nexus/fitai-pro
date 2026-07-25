import { NextResponse } from 'next/server'
import { logError } from '@/lib/error-logger'
import { getActiveWorkout } from '@/lib/services/workout'
import { requireUser, workoutErrorResponse } from '../_lib'

// Part 6 — resume-after-refresh/navigation/network-drop: returns the
// in-progress session (or null) with exercises + logged sets, in order.
export async function GET() {
  try {
    const { supabase, user } = await requireUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const result = await getActiveWorkout(supabase, user.id)
    if (!result.ok) return workoutErrorResponse(result)
    return NextResponse.json({ success: true, workout: result.data })
  } catch (e) {
    await logError('workouts:active', e, { severity: 'error' })
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

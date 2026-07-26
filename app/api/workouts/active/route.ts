import { NextRequest, NextResponse } from 'next/server'
import { logError } from '@/lib/error-logger'
import { getActiveWorkout } from '@/lib/services/workout'
import { requireUser, workoutErrorResponse, resolveContextParam } from '../_lib'

// Part 6 — resume-after-refresh/navigation/network-drop: returns the
// in-progress session (or null) with exercises + logged sets, in order.
export async function GET(req: NextRequest) {
  try {
    const { supabase, user } = await requireUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const context = resolveContextParam(new URL(req.url).searchParams.get('context'))
    const result = await getActiveWorkout(supabase, user.id, context)
    if (!result.ok) return workoutErrorResponse(result)
    return NextResponse.json({ success: true, workout: result.data })
  } catch (e) {
    await logError('workouts:active', e, { severity: 'error' })
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

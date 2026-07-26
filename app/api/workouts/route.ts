import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createServiceClient } from '@/lib/supabase/server'
import { logError } from '@/lib/error-logger'
import { checkRateLimit } from '@/lib/rate-limit'
import { emitMemberEvent } from '@/lib/services/events'
import { startWorkout, getWorkoutHistory } from '@/lib/services/workout'
import { requireUser, workoutErrorResponse, resolveContextParam } from './_lib'

const StartWorkoutSchema = z.object({ dayLabel: z.string().min(1).max(30), context: z.enum(['individual', 'gym']).optional() })

// POST — startWorkout (Part 2/5): idempotent create-or-resume, same shape as
// checkins/start. GET — getWorkoutHistory (Part 15).
export async function POST(req: NextRequest) {
  try {
    const { supabase, user } = await requireUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    if (!(await checkRateLimit(`workout-start:${user.id}`, 20, 60 * 60 * 1000))) {
      return NextResponse.json({ error: 'Too many requests. Please try again later.' }, { status: 429 })
    }

    const parsed = StartWorkoutSchema.safeParse(await req.json().catch(() => null))
    if (!parsed.success) return NextResponse.json({ error: 'A workout day is required.' }, { status: 400 })

    const context = resolveContextParam(parsed.data.context)
    const result = await startWorkout(supabase, user.id, context, parsed.data.dayLabel)
    if (!result.ok) return workoutErrorResponse(result)

    if (!result.data.resumed) {
      // Narrow, documented exception to "authenticated client only" — see
      // the header comment in lib/services/workout.ts. Non-fatal: a failed
      // event emission must never fail the workout that already started.
      const eventsClient = createServiceClient()
      await emitMemberEvent(eventsClient, {
        eventType: 'workout.started',
        memberId: result.data.bundle.session.member_id,
        gymId: result.data.bundle.session.gym_id,
        payload: { session_id: result.data.bundle.session.id },
        actorType: 'member',
        actorId: result.data.bundle.session.member_id,
        source: 'workout-service',
      }).catch(e => logError('workouts:start:event', e, { severity: 'warning', memberId: result.data.bundle.session.member_id }))
    }

    return NextResponse.json({ success: true, ...result.data })
  } catch (e) {
    await logError('workouts:start', e, { severity: 'error' })
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function GET(req: NextRequest) {
  try {
    const { supabase, user } = await requireUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const url = new URL(req.url)
    const limitParam = url.searchParams.get('limit')
    const limit = limitParam ? Math.min(Math.max(parseInt(limitParam, 10) || 20, 1), 50) : 20
    const context = resolveContextParam(url.searchParams.get('context'))

    const result = await getWorkoutHistory(supabase, user.id, context, limit)
    if (!result.ok) return workoutErrorResponse(result)
    return NextResponse.json({ success: true, workouts: result.data })
  } catch (e) {
    await logError('workouts:history', e, { severity: 'error' })
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

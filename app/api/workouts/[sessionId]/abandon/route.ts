import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { logError } from '@/lib/error-logger'
import { checkRateLimit } from '@/lib/rate-limit'
import { emitMemberEvent } from '@/lib/services/events'
import { abandonWorkout } from '@/lib/services/workout'
import { evaluateMemberSignals } from '@/lib/services/signals'
import { requireUser, workoutErrorResponse, resolveContextParam } from '../../_lib'

// Part 13 — never deletes the session or its sets. Idempotent: abandoning an
// already-abandoned workout returns it unchanged.
export async function POST(req: Request, { params }: { params: { sessionId: string } }) {
  try {
    const { supabase, user } = await requireUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    if (!(await checkRateLimit(`workout-abandon:${user.id}`, 20, 60 * 60 * 1000))) {
      return NextResponse.json({ error: 'Too many requests. Please try again later.' }, { status: 429 })
    }

    const body = await req.json().catch(() => ({}))
    const context = resolveContextParam((body as { context?: unknown })?.context)
    const result = await abandonWorkout(supabase, user.id, context, params.sessionId)
    if (!result.ok) return workoutErrorResponse(result)

    if (!result.data.alreadyDone) {
      const eventsClient = createServiceClient()
      const memberId = result.data.session.member_id
      await emitMemberEvent(eventsClient, {
        eventType: 'workout.abandoned',
        memberId,
        gymId: result.data.session.gym_id,
        payload: { session_id: result.data.session.id },
        actorType: 'member',
        actorId: memberId,
        source: 'workout-service',
      }).catch(e => logError('workouts:abandon:event', e, { severity: 'warning', memberId }))

      await evaluateMemberSignals(eventsClient, memberId, ['workout.adherence_declining'])
        .catch(e => logError('signals:workout-abandon-trigger', e, { severity: 'warning', memberId }))
    }

    return NextResponse.json({ success: true, workout: result.data.session })
  } catch (e) {
    await logError('workouts:abandon', e, { severity: 'error' })
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

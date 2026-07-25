import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { logError } from '@/lib/error-logger'
import { checkRateLimit } from '@/lib/rate-limit'
import { skipExercise, completeExercise } from '@/lib/services/workout'
import { requireUser, workoutErrorResponse } from '../../../_lib'

// Parts 10/11 — one endpoint for both terminal exercise actions (never
// deletes the row either way): { action: 'skip', reason? } or { action: 'complete' }.
const PatchSchema = z.union([
  z.object({ action: z.literal('skip'), reason: z.string().max(200).nullable().optional() }),
  z.object({ action: z.literal('complete') }),
])

export async function PATCH(req: NextRequest, { params }: { params: { sessionId: string; exerciseId: string } }) {
  try {
    const { supabase, user } = await requireUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    if (!(await checkRateLimit(`workout-exercise:${user.id}`, 120, 60 * 60 * 1000))) {
      return NextResponse.json({ error: 'Too many requests. Please try again later.' }, { status: 429 })
    }

    const parsed = PatchSchema.safeParse(await req.json().catch(() => null))
    if (!parsed.success) return NextResponse.json({ error: 'Invalid request' }, { status: 400 })

    const result =
      parsed.data.action === 'skip'
        ? await skipExercise(supabase, user.id, params.exerciseId, parsed.data.reason ?? null)
        : await completeExercise(supabase, user.id, params.exerciseId)

    if (!result.ok) return workoutErrorResponse(result)
    return NextResponse.json({ success: true, exercise: result.data })
  } catch (e) {
    await logError('workouts:exercise:patch', e, { severity: 'error' })
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { logError } from '@/lib/error-logger'
import { checkRateLimit } from '@/lib/rate-limit'
import { skipExercise, completeExercise } from '@/lib/services/workout'
import { requireUser, workoutErrorResponse, resolveContextParam } from '../../../_lib'

// Parts 10/11 — one endpoint for both terminal exercise actions (never
// deletes the row either way): { action: 'skip', reason? } or { action: 'complete' }.
const PatchSchema = z.union([
  z.object({ action: z.literal('skip'), reason: z.string().max(200).nullable().optional(), context: z.enum(['individual', 'gym']).optional() }),
  z.object({ action: z.literal('complete'), context: z.enum(['individual', 'gym']).optional() }),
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

    const context = resolveContextParam(parsed.data.context)
    const result =
      parsed.data.action === 'skip'
        ? await skipExercise(supabase, user.id, context, params.exerciseId, parsed.data.reason ?? null)
        : await completeExercise(supabase, user.id, context, params.exerciseId)

    if (!result.ok) return workoutErrorResponse(result)
    return NextResponse.json({ success: true, exercise: result.data })
  } catch (e) {
    await logError('workouts:exercise:patch', e, { severity: 'error' })
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { logError } from '@/lib/error-logger'
import { checkRateLimit } from '@/lib/rate-limit'
import { logSet } from '@/lib/services/workout'
import { requireUser, workoutErrorResponse, resolveContextParam } from '../../../../_lib'

// Part 7 — modality-aware validation happens in the service layer (it needs
// the exercise's tracking_modality, which this route doesn't know). This is
// intentionally the only schema check made here: request SHAPE, not meaning.
const LogSetSchema = z.object({
  setNumber: z.number().int().min(1).max(50),
  setType: z.enum(['working', 'warmup', 'drop']).optional(),
  actualLoad: z.number().min(0).nullable().optional(),
  actualReps: z.number().int().min(0).nullable().optional(),
  actualDurationSeconds: z.number().int().min(0).nullable().optional(),
  completed: z.boolean().optional(),
  notes: z.string().max(500).nullable().optional(),
  context: z.enum(['individual', 'gym']).optional(),
})

export async function POST(req: NextRequest, { params }: { params: { sessionId: string; exerciseId: string } }) {
  try {
    const { supabase, user } = await requireUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    if (!(await checkRateLimit(`workout-log-set:${user.id}`, 300, 60 * 60 * 1000))) {
      return NextResponse.json({ error: 'Too many requests. Please try again later.' }, { status: 429 })
    }

    const parsed = LogSetSchema.safeParse(await req.json().catch(() => null))
    if (!parsed.success) return NextResponse.json({ error: 'Invalid set data' }, { status: 400 })

    const { context: rawContext, ...setData } = parsed.data
    const context = resolveContextParam(rawContext)
    const result = await logSet(supabase, user.id, context, { sessionExerciseId: params.exerciseId, ...setData })
    if (!result.ok) return workoutErrorResponse(result)
    return NextResponse.json({ success: true, set: result.data })
  } catch (e) {
    await logError('workouts:log-set', e, { severity: 'error' })
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

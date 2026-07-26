import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { logError } from '@/lib/error-logger'
import { checkRateLimit } from '@/lib/rate-limit'
import { editSet, deleteSet } from '@/lib/services/workout'
import { requireUser, workoutErrorResponse, resolveContextParam } from '../../_lib'

// Part 8 — correcting a mistake. set_number/session_exercise_id are
// deliberately not editable here (renumbering risks the DB's own uniqueness
// constraint) — only the performed values themselves.
const EditSetSchema = z.object({
  actualLoad: z.number().min(0).nullable().optional(),
  actualReps: z.number().int().min(0).nullable().optional(),
  actualDurationSeconds: z.number().int().min(0).nullable().optional(),
  setType: z.enum(['working', 'warmup', 'drop']).optional(),
  completed: z.boolean().optional(),
  notes: z.string().max(500).nullable().optional(),
  context: z.enum(['individual', 'gym']).optional(),
})

export async function PATCH(req: NextRequest, { params }: { params: { setId: string } }) {
  try {
    const { supabase, user } = await requireUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    if (!(await checkRateLimit(`workout-edit-set:${user.id}`, 120, 60 * 60 * 1000))) {
      return NextResponse.json({ error: 'Too many requests. Please try again later.' }, { status: 429 })
    }

    const parsed = EditSetSchema.safeParse(await req.json().catch(() => null))
    if (!parsed.success) return NextResponse.json({ error: 'Invalid set data' }, { status: 400 })

    const { context: rawContext, ...patch } = parsed.data
    const context = resolveContextParam(rawContext)
    const result = await editSet(supabase, user.id, context, params.setId, patch)
    if (!result.ok) return workoutErrorResponse(result)
    return NextResponse.json({ success: true, set: result.data })
  } catch (e) {
    await logError('workouts:edit-set', e, { severity: 'error' })
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { setId: string } }) {
  try {
    const { supabase, user } = await requireUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    if (!(await checkRateLimit(`workout-delete-set:${user.id}`, 120, 60 * 60 * 1000))) {
      return NextResponse.json({ error: 'Too many requests. Please try again later.' }, { status: 429 })
    }

    const context = resolveContextParam(new URL(req.url).searchParams.get('context'))
    const result = await deleteSet(supabase, user.id, context, params.setId)
    if (!result.ok) return workoutErrorResponse(result)
    return NextResponse.json({ success: true, deleted: result.data })
  } catch (e) {
    await logError('workouts:delete-set', e, { severity: 'error' })
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

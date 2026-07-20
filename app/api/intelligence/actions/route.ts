import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@supabase/supabase-js'
import { recordWorkflowAction } from '@/lib/services/trainerIntelligence'
import { logError } from '@/lib/error-logger'
import { checkRateLimit } from '@/lib/rate-limit'
import { TRAINER_NOTE_MAX_LENGTH } from '@/lib/intelligence/config'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
)

const ActionSchema = z.object({
  signalId: z.string().uuid(),
  action: z.enum(['acknowledged', 'actioned', 'dismissed']),
  note: z.string().max(TRAINER_NOTE_MAX_LENGTH).optional(),
})

// Acknowledge / actioned / dismiss a signal in the Trainer Intelligence
// Feed. gym_id and actor identity are always server-resolved from the
// caller's own session — never accepted from the client, so a trainer
// cannot spoof another gym, another trainer, or another member.
export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const token = authHeader.replace('Bearer ', '')
    const { data: { user }, error: authError } = await supabase.auth.getUser(token)
    if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    if (!(await checkRateLimit(`intelligence-action:${user.id}`, 120, 60 * 60 * 1000))) {
      return NextResponse.json({ error: 'Too many requests. Please try again later.' }, { status: 429 })
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('id, role, gym_id')
      .eq('user_id', user.id)
      .eq('is_primary', true)
      .single()

    if (!profile || !['gym_owner', 'trainer'].includes(profile.role) || !profile.gym_id) {
      return NextResponse.json({ error: 'Only gym staff can act on the intelligence feed' }, { status: 403 })
    }

    const parsed = ActionSchema.safeParse(await req.json().catch(() => null))
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid request — ' + parsed.error.message }, { status: 400 })
    }

    const result = await recordWorkflowAction(supabase, {
      signalId: parsed.data.signalId,
      gymId: profile.gym_id,
      actorId: profile.id,
      actorRole: profile.role as 'trainer' | 'gym_owner',
      action: parsed.data.action,
      note: parsed.data.note !== undefined ? parsed.data.note : undefined,
    })

    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
    return NextResponse.json({ success: true, action: result.row })
  } catch (err) {
    await logError('intelligence:action', err, { severity: 'error' })
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Internal server error' }, { status: 500 })
  }
}

import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { requireSuperAdmin } from '@/lib/admin/requireSuperAdmin'
import { logError } from '@/lib/error-logger'
import { rebuildMemberState } from '@/lib/services/memberState'
import { rebuildMemberSignals } from '@/lib/services/signals'
import { rebuildMemberMemories } from '@/lib/services/memberMemory'
import { refreshScoreCache } from '@/lib/services/score'

// Developer/Admin only. Powers both "Regenerate Intelligence" and
// "Recalculate Scores" (they're the same real pipeline — member_state ->
// signals -> memories -> Vytal Score cache — there's no separate "just the
// score" production entry point to call instead, and calling the full
// pipeline is cheap and idempotent). Batched by offset/limit for the same
// reason /generate is batched: hundreds of members would exceed a single
// request's maxDuration otherwise. Scoped to is_demo members of ONE gym
// only — this route can never touch a real customer's data.
export const maxDuration = 300
const BATCH_SIZE = 40

export async function POST(req: NextRequest) {
  const caller = await requireSuperAdmin()
  if (!caller) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const body = await req.json().catch(() => null) as { gymId?: string; offset?: number } | null
  if (!body?.gymId) return NextResponse.json({ error: 'gymId is required' }, { status: 400 })
  const offset = typeof body.offset === 'number' && body.offset >= 0 ? body.offset : 0

  const supabase = createServiceClient()

  const { data: members, error, count } = await supabase
    .from('profiles')
    .select('id', { count: 'exact' })
    .eq('gym_id', body.gymId)
    .eq('is_demo', true)
    .eq('role', 'member')
    .order('id', { ascending: true })
    .range(offset, offset + BATCH_SIZE - 1)

  if (error) {
    await logError('demo-generator:rebuild', error.message, { severity: 'warning', context: { gymId: body.gymId } })
    return NextResponse.json({ error: 'Could not load members' }, { status: 500 })
  }

  const errors: { memberId: string; error: string }[] = []
  for (const member of members ?? []) {
    try {
      await rebuildMemberState(supabase, member.id)
      await rebuildMemberSignals(supabase, member.id)
      await rebuildMemberMemories(supabase, member.id)
      await refreshScoreCache(supabase, member.id)
    } catch (err) {
      errors.push({ memberId: member.id, error: err instanceof Error ? err.message : String(err) })
    }
  }

  const total = count ?? 0
  const nextOffset = offset + (members?.length ?? 0)
  return NextResponse.json({
    processed: members?.length ?? 0,
    total,
    nextOffset,
    done: nextOffset >= total,
    errors,
  })
}

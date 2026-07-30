import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { requireSuperAdmin } from '@/lib/admin/requireSuperAdmin'
import { logError } from '@/lib/error-logger'
import { resetMemberHistory } from '@/lib/demo/generator/orchestrator'
import { MEMBER_CATEGORIES, type MemberCategory } from '@/lib/demo/generator/populationModel'

// Developer/Admin only — "Reset Member." Only ever operates on a profile
// already flagged is_demo = true (checked below before doing anything) —
// this can never be pointed at a real member's account, even by a caller
// who already passed the super_admin gate.
export const maxDuration = 120

export async function POST(req: NextRequest) {
  const caller = await requireSuperAdmin()
  if (!caller) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const body = await req.json().catch(() => null) as { profileId?: string; category?: string; historyDays?: number; useAI?: boolean } | null
  if (!body?.profileId) return NextResponse.json({ error: 'profileId is required' }, { status: 400 })

  const category = body.category && (MEMBER_CATEGORIES as readonly string[]).includes(body.category)
    ? (body.category as MemberCategory)
    : 'consistent'
  const historyDays = body.historyDays === 60 || body.historyDays === 90 ? body.historyDays : 30

  const supabase = createServiceClient()

  const { data: profile } = await supabase.from('profiles').select('id, gym_id, is_demo').eq('id', body.profileId).maybeSingle()
  if (!profile || !profile.is_demo) {
    return NextResponse.json({ error: 'Member not found, or is not a demo-generated member' }, { status: 404 })
  }
  if (!profile.gym_id) {
    return NextResponse.json({ error: 'Member has no gym association' }, { status: 400 })
  }

  const result = await resetMemberHistory(supabase, body.profileId, profile.gym_id, category, historyDays as 30 | 60 | 90, body.useAI === true)
  if (!result.ok) {
    await logError('demo-generator:reset-member', result.error ?? 'unknown error', { severity: 'warning', context: { profileId: body.profileId } })
    return NextResponse.json({ error: result.error }, { status: 500 })
  }
  return NextResponse.json({ success: true })
}

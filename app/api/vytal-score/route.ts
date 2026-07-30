import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { getOrComputeScore, refreshScoreCache } from '@/lib/services/score'
import { canAccessMemberRow } from '@/lib/services/permissions'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
)

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('Authorization')
  if (!authHeader) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const token = authHeader.replace('Bearer ', '')
  const { data: { user }, error: authError } = await supabase.auth.getUser(token)
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role, gym_id')
    .eq('user_id', user.id)
    .eq('is_primary', true)
    .single()

  if (!profile) return NextResponse.json({ error: 'Profile not found' }, { status: 404 })

  // Allow staff to query any member's score by ?memberId=
  const url = new URL(req.url)
  const requestedMemberId = url.searchParams.get('memberId')
  const forceRefresh = url.searchParams.get('refresh') === '1'

  let memberId = profile.id as string

  if (requestedMemberId && requestedMemberId !== memberId) {
    // Verify requester has permission
    if (!['gym_owner', 'trainer', 'super_admin'].includes(profile.role as string)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
    if (profile.role !== 'super_admin') {
      const { data: targetProfile } = await supabase
        .from('profiles')
        .select('gym_id, role, assigned_trainer_id')
        .eq('id', requestedMemberId)
        .single()
      if (!targetProfile || !canAccessMemberRow(profile as any, targetProfile as any)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
      }
    }
    memberId = requestedMemberId
  }

  try {
    const score = forceRefresh
      ? await refreshScoreCache(supabase, memberId)
      : await getOrComputeScore(supabase, memberId)
    return NextResponse.json({ score })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

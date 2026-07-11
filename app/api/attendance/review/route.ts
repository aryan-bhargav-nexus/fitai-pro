import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { reviewCheckIn } from '@/lib/services/attendance'
import { updateStreak, checkAndAwardBadges } from '@/lib/services/gamification'
import { refreshScoreCache } from '@/lib/services/score'
import { writeMemberEvent } from '@/lib/services/plans'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
)

// Gym owner / trainer approves or rejects a member's check-in request.
export async function POST(req: NextRequest) {
  const authHeader = req.headers.get('Authorization')
  if (!authHeader) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const token = authHeader.replace('Bearer ', '')
  const { data: { user }, error: authError } = await supabase.auth.getUser(token)
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role, gym_id')
    .eq('user_id', user.id)
    .single()

  if (!profile || !['gym_owner', 'trainer'].includes(profile.role)) {
    return NextResponse.json({ error: 'Only gym staff can review check-ins' }, { status: 403 })
  }

  const { requestId, decision } = (await req.json().catch(() => ({}))) as {
    requestId?: string
    decision?: 'approve' | 'reject'
  }
  if (!requestId || (decision !== 'approve' && decision !== 'reject')) {
    return NextResponse.json({ error: 'requestId and decision (approve|reject) are required' }, { status: 400 })
  }

  const result = await reviewCheckIn(supabase, requestId, profile.id, profile.gym_id, decision)
  if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 })

  // Approved check-ins drive streaks, badges and the Vytal Score (fire-and-forget).
  if (result.approved && result.memberId) {
    const memberId = result.memberId
    Promise.all([
      updateStreak(supabase, memberId),
      checkAndAwardBadges(supabase, memberId, profile.gym_id),
      refreshScoreCache(supabase, memberId),
      writeMemberEvent(supabase, memberId, profile.gym_id, 'attendance.check_in', { approved_by: profile.id }),
    ]).catch(err => console.error('[attendance/review] side effects failed:', err))
  }

  return NextResponse.json({ success: true, approved: result.approved })
}

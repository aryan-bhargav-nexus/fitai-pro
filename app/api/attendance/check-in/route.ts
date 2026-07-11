import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { validateQRToken, recordAttendance, checkedInToday } from '@/lib/services/attendance'
import { updateStreak, checkAndAwardBadges } from '@/lib/services/gamification'
import { refreshScoreCache } from '@/lib/services/score'
import { writeMemberEvent } from '@/lib/services/plans'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
)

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

  if (!profile || profile.role !== 'member') {
    return NextResponse.json({ error: 'Only members can check in via QR' }, { status: 403 })
  }

  const memberId = profile.id as string
  const gymId = profile.gym_id as string

  const body = await req.json().catch(() => ({}))
  const { tokenId } = body as { tokenId?: string }

  let method: 'qr' | 'manual' = 'manual'
  let qrTokenId: string | undefined

  if (tokenId) {
    const validation = await validateQRToken(supabase, tokenId)
    if (!validation.valid) {
      return NextResponse.json({ error: validation.reason }, { status: 400 })
    }
    if (validation.gymId !== gymId) {
      return NextResponse.json({ error: 'QR code is for a different gym' }, { status: 400 })
    }
    method = 'qr'
    qrTokenId = tokenId
  }

  const result = await recordAttendance(supabase, memberId, gymId, method, qrTokenId)

  if (!result.success) {
    return NextResponse.json({ error: result.error || 'Check-in failed' }, { status: 500 })
  }

  if (result.alreadyCheckedIn) {
    return NextResponse.json({ success: true, alreadyCheckedIn: true, message: 'You already checked in today!' })
  }

  // Post check-in side effects (non-blocking, fire-and-forget)
  Promise.all([
    updateStreak(supabase, memberId),
    checkAndAwardBadges(supabase, memberId, gymId),
    refreshScoreCache(supabase, memberId),
    writeMemberEvent(supabase, memberId, gymId, 'attendance.check_in', { method, qrTokenId }),
  ]).catch(err => console.error('[check-in] side effects failed:', err))

  return NextResponse.json({ success: true, message: 'Check-in recorded!' })
}

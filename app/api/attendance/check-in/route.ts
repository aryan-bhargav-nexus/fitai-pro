import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { requestCheckIn, getTodayStatus } from '@/lib/services/attendance'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
)

async function resolveMember(req: NextRequest) {
  const authHeader = req.headers.get('Authorization')
  if (!authHeader) return { error: 'Unauthorized', status: 401 as const }
  const token = authHeader.replace('Bearer ', '')
  const { data: { user }, error } = await supabase.auth.getUser(token)
  if (error || !user) return { error: 'Unauthorized', status: 401 as const }

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role, gym_id')
    .eq('user_id', user.id)
    .eq('is_primary', true)
    .single()

  if (!profile || profile.role !== 'member') return { error: 'Only members can check in', status: 403 as const }
  if (!profile.gym_id) return { error: 'You are not linked to a gym yet', status: 400 as const }
  return { memberId: profile.id as string, gymId: profile.gym_id as string }
}

// Today's check-in status for the signed-in member.
export async function GET(req: NextRequest) {
  const m = await resolveMember(req)
  if ('error' in m) return NextResponse.json({ error: m.error }, { status: m.status })
  const status = await getTodayStatus(supabase, m.memberId)
  return NextResponse.json({ status })
}

// Member requests a check-in (awaits staff approval).
export async function POST(req: NextRequest) {
  const m = await resolveMember(req)
  if ('error' in m) return NextResponse.json({ error: m.error }, { status: m.status })
  const result = await requestCheckIn(supabase, m.memberId, m.gymId)
  if (!result.success) return NextResponse.json({ error: result.error || 'Check-in request failed' }, { status: 500 })
  return NextResponse.json({ success: true, status: result.status })
}

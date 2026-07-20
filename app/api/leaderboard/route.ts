import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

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

  const gymId = profile.role === 'super_admin'
    ? new URL(req.url).searchParams.get('gymId')
    : (profile.gym_id as string)

  if (!gymId) return NextResponse.json({ error: 'gymId required' }, { status: 400 })

  // Get all members in gym with their cached scores and streaks
  const { data: members } = await supabase
    .from('profiles')
    .select('id, name')
    .eq('gym_id', gymId)
    .eq('role', 'member')

  if (!members || members.length === 0) {
    return NextResponse.json({ leaderboard: [] })
  }

  const memberIds = (members as { id: string; name: string }[]).map(m => m.id)

  const [scoresRes, streaksRes, badgesRes] = await Promise.all([
    supabase
      .from('vytal_score_cache')
      .select('member_id, total_score')
      .in('member_id', memberIds),
    supabase
      .from('streaks')
      .select('member_id, current_streak')
      .in('member_id', memberIds),
    supabase
      .from('member_badges')
      .select('member_id')
      .in('member_id', memberIds),
  ])

  const scoreMap = new Map<string, number>()
  for (const s of (scoresRes.data || []) as { member_id: string; total_score: number }[]) {
    scoreMap.set(s.member_id, s.total_score)
  }

  const streakMap = new Map<string, number>()
  for (const s of (streaksRes.data || []) as { member_id: string; current_streak: number }[]) {
    streakMap.set(s.member_id, s.current_streak)
  }

  const badgeCountMap = new Map<string, number>()
  for (const b of (badgesRes.data || []) as { member_id: string }[]) {
    badgeCountMap.set(b.member_id, (badgeCountMap.get(b.member_id) ?? 0) + 1)
  }

  const leaderboard = (members as { id: string; name: string }[])
    .map(m => ({
      memberId: m.id,
      name: m.name,
      vytalScore: scoreMap.get(m.id) ?? 0,
      streak: streakMap.get(m.id) ?? 0,
      badgeCount: badgeCountMap.get(m.id) ?? 0,
      isCurrentUser: m.id === profile.id,
    }))
    .sort((a, b) => b.vytalScore - a.vytalScore)
    .map((m, i) => ({ ...m, rank: i + 1 }))

  return NextResponse.json({ leaderboard })
}

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { getMemberBadges } from '@/lib/services/gamification'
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

  const url = new URL(req.url)
  const requestedMemberId = url.searchParams.get('memberId')
  let memberId = profile.id as string

  if (requestedMemberId && requestedMemberId !== memberId) {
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

  const badges = await getMemberBadges(supabase, memberId)

  // Also fetch all badges catalog for "locked" state display
  const { data: allBadges } = await supabase
    .from('badges')
    .select('code, name, description, icon_emoji, category')
    .order('category')

  const earnedCodes = new Set(badges.map(b => b.badge_code))
  const catalog = (allBadges || []).map(b => ({
    ...(b as { code: string; name: string; description: string; icon_emoji: string; category: string }),
    earned: earnedCodes.has((b as { code: string }).code),
    earned_at: badges.find(eb => eb.badge_code === (b as { code: string }).code)?.earned_at ?? null,
  }))

  return NextResponse.json({ badges: catalog })
}

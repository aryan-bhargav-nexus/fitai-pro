import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
)

// GET — list challenges for a gym (active ones for members, all for staff)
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

  const gymId = profile.gym_id as string
  if (!gymId) return NextResponse.json({ challenges: [] })

  const now = new Date().toISOString()
  const query = supabase
    .from('gym_challenges')
    .select(`
      id, title, description, target_metric, target_value,
      start_date, end_date, created_at,
      challenge_members(member_id)
    `)
    .eq('gym_id', gymId)
    .order('start_date', { ascending: false })

  if (profile.role === 'member') {
    query.lte('start_date', now).gte('end_date', now)
  }

  const { data, error } = await query
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const memberId = profile.id as string
  const challenges = (data || []).map(c => ({
    ...(c as object),
    participantCount: ((c as { challenge_members: { member_id: string }[] }).challenge_members || []).length,
    isJoined: ((c as { challenge_members: { member_id: string }[] }).challenge_members || []).some(m => m.member_id === memberId),
    challenge_members: undefined,
  }))

  return NextResponse.json({ challenges })
}

// POST — create challenge (staff only) or join challenge (member)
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
    .eq('is_primary', true)
    .single()

  if (!profile) return NextResponse.json({ error: 'Profile not found' }, { status: 404 })

  const body = await req.json()

  // Member joining a challenge
  if (profile.role === 'member') {
    const { challengeId } = body as { challengeId: string }
    if (!challengeId) return NextResponse.json({ error: 'challengeId required' }, { status: 400 })

    // Challenge must exist and belong to the requester's own gym — never
    // trust challengeId in isolation from the requester's identity.
    const { data: challenge } = await supabase
      .from('gym_challenges')
      .select('id, gym_id')
      .eq('id', challengeId)
      .single()

    if (!challenge) {
      return NextResponse.json({ error: 'Challenge not found' }, { status: 404 })
    }
    if (challenge.gym_id !== profile.gym_id) {
      return NextResponse.json({ error: 'Challenge does not belong to your gym' }, { status: 403 })
    }

    const { error } = await supabase.from('challenge_members').insert({
      challenge_id: challengeId,
      member_id: profile.id,
    })

    if (error) {
      if (error.code === '23505') return NextResponse.json({ error: 'Already joined' }, { status: 409 })
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, message: 'Joined challenge!' })
  }

  // Staff creating a challenge
  if (!['gym_owner', 'trainer', 'super_admin'].includes(profile.role as string)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { title, description, targetMetric, targetValue, startDate, endDate } = body as {
    title: string
    description?: string
    targetMetric: 'checkins' | 'streak' | 'inbody_score'
    targetValue: number
    startDate: string
    endDate: string
  }

  if (!title || !targetMetric || !targetValue || !startDate || !endDate) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
  }

  const { data, error } = await supabase.from('gym_challenges').insert({
    gym_id: profile.gym_id,
    title,
    description: description ?? null,
    target_metric: targetMetric,
    target_value: targetValue,
    start_date: startDate,
    end_date: endDate,
  }).select('id').single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ success: true, challengeId: (data as { id: string }).id })
}

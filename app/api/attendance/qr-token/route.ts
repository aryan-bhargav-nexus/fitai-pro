import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { generateQRToken } from '@/lib/services/attendance'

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
    .select('role, gym_id')
    .eq('user_id', user.id)
    .single()

  if (!profile || !['gym_owner', 'trainer', 'super_admin'].includes(profile.role as string)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const gymId = profile.gym_id as string | null
  if (!gymId && profile.role !== 'super_admin') {
    return NextResponse.json({ error: 'No gym associated' }, { status: 400 })
  }

  // Allow override for super_admin
  const body = await req.json().catch(() => ({}))
  const targetGymId = (body.gymId as string | undefined) || gymId
  if (!targetGymId) return NextResponse.json({ error: 'gymId required' }, { status: 400 })

  try {
    const tokenId = await generateQRToken(supabase, targetGymId)
    const checkInUrl = `${process.env.NEXT_PUBLIC_APP_URL || ''}/check-in?token=${tokenId}`
    return NextResponse.json({ tokenId, checkInUrl, expiresInSeconds: 60 })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

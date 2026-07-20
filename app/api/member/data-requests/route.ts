import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { logError } from '@/lib/error-logger'
import { checkRateLimit } from '@/lib/rate-limit'
import { createDataRequest, listMemberDataRequests } from '@/lib/services/dataRequests'

const CreateRequestSchema = z.object({
  requestType: z.enum(['access_export', 'correction', 'deletion', 'consent_withdrawal']),
  memberNote: z.string().max(1000).nullable().optional(),
})

async function resolveProfile(requestingUserId: string) {
  const supabase = createServiceClient()
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('id, gym_id')
    .eq('user_id', requestingUserId)
    .eq('is_primary', true)
    .single()
  return { supabase, profile, error }
}

export async function GET() {
  try {
    const userSupabase = createClient()
    const { data: { user: requestingUser } } = await userSupabase.auth.getUser()
    if (!requestingUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { supabase, profile, error: profileError } = await resolveProfile(requestingUser.id)
    if (profileError || !profile) return NextResponse.json({ error: 'Profile not found' }, { status: 404 })

    const requests = await listMemberDataRequests(supabase, profile.id)
    return NextResponse.json({ requests })
  } catch (err) {
    await logError('data-requests:list', err, { severity: 'error' })
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Internal server error' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const userSupabase = createClient()
    const { data: { user: requestingUser } } = await userSupabase.auth.getUser()
    if (!requestingUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    if (!(await checkRateLimit(`data-requests:${requestingUser.id}`, 10, 60 * 60 * 1000))) {
      return NextResponse.json({ error: 'Too many requests. Please try again later.' }, { status: 429 })
    }

    const rawBody = await req.json().catch(() => null)
    const parsed = CreateRequestSchema.safeParse(rawBody)
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid request — ' + parsed.error.message }, { status: 400 })
    }

    const { supabase, profile, error: profileError } = await resolveProfile(requestingUser.id)
    if (profileError || !profile) return NextResponse.json({ error: 'Profile not found' }, { status: 404 })

    const result = await createDataRequest(supabase, profile.id, profile.gym_id, parsed.data.requestType, parsed.data.memberNote)
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 500 })

    return NextResponse.json({ success: true, request: result.request, alreadyOpen: result.alreadyOpen })
  } catch (err) {
    await logError('data-requests:create', err, { severity: 'error' })
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Internal server error' }, { status: 500 })
  }
}

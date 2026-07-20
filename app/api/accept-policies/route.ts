import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { logError } from '@/lib/error-logger'
import { checkRateLimit } from '@/lib/rate-limit'
import { recordAcceptance } from '@/lib/services/policyAcceptance'

// The first-login policy gate's recording endpoint. Always operates on the
// caller's own profile (resolved server-side from the session) — no client-
// supplied member id, matching /api/complete-profile's pattern.
export async function POST(req: NextRequest) {
  try {
    const userSupabase = createClient()
    const { data: { user: requestingUser } } = await userSupabase.auth.getUser()
    if (!requestingUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    if (!(await checkRateLimit(`accept-policies:${requestingUser.id}`, 20, 60 * 60 * 1000))) {
      return NextResponse.json({ error: 'Too many requests. Please try again later.' }, { status: 429 })
    }

    const body = await req.json().catch(() => null)
    if (body?.confirmedAdult !== true || body?.agreedToPolicies !== true) {
      return NextResponse.json({ error: 'You must confirm you are 18+ and accept the Terms and Privacy Policy to continue.' }, { status: 400 })
    }

    const supabase = createServiceClient()
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id')
      .eq('user_id', requestingUser.id)
      .eq('is_primary', true)
      .single()
    if (profileError || !profile) return NextResponse.json({ error: 'Profile not found' }, { status: 404 })

    const result = await recordAcceptance(supabase, profile.id, 'first_login')
    if (!result.ok) {
      return NextResponse.json({ error: 'Could not record acceptance: ' + result.error }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    await logError('accept-policies', err, { severity: 'error' })
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Internal server error' }, { status: 500 })
  }
}

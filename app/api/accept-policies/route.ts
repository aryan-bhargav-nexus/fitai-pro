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

    const body = await req.json().catch(() => null)
    if (body?.confirmedAdult !== true || body?.agreedToPolicies !== true) {
      return NextResponse.json({ error: 'You must confirm you are 18+ and accept the Terms and Privacy Policy to continue.' }, { status: 400 })
    }

    const supabase = createServiceClient()

    // The rate-limit check and the profile lookup are independent of each
    // other's result (the limiter only needs requestingUser.id; the lookup
    // doesn't need the limiter's outcome) — run them concurrently instead of
    // one after another so this doesn't cost two sequential round trips on
    // the "Saving..." critical path. Both are still fully awaited and gated
    // on below before anything is written.
    const [allowed, profileResult] = await Promise.all([
      checkRateLimit(`accept-policies:${requestingUser.id}`, 20, 60 * 60 * 1000),
      supabase.from('profiles').select('id').eq('user_id', requestingUser.id).eq('is_primary', true).single(),
    ])

    if (!allowed) {
      return NextResponse.json({ error: 'Too many requests. Please try again later.' }, { status: 429 })
    }

    const { data: profile, error: profileError } = profileResult
    if (profileError || !profile) return NextResponse.json({ error: 'Profile not found' }, { status: 404 })

    const result = await recordAcceptance(supabase, profile.id, 'first_login')
    if (!result.ok) {
      // recordAcceptance already logs the real Postgres error server-side —
      // never forward raw DB error text to the client.
      return NextResponse.json({ error: 'Could not save your acceptance. Please try again.' }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    await logError('accept-policies', err, { severity: 'error' })
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

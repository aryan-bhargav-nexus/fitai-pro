import { NextRequest, NextResponse } from 'next/server'
import type { EmailOtpType } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'

// Email-confirmation callback. Supabase's confirmation link lands here with
// either a `token_hash` + `type` (recommended OTP flow) or a `code` (PKCE flow).
// We verify it, which sets the session cookie, then redirect the now-verified
// user onward (defaulting to onboarding).
export async function GET(req: NextRequest) {
  const { searchParams, origin } = new URL(req.url)
  const tokenHash = searchParams.get('token_hash')
  const type = searchParams.get('type') as EmailOtpType | null
  const code = searchParams.get('code')

  // Only allow a same-origin, relative redirect target (prevents open redirects).
  let next = searchParams.get('next') || '/onboard'
  if (!next.startsWith('/')) {
    try {
      const u = new URL(next)
      next = u.origin === origin ? u.pathname + u.search : '/onboard'
    } catch {
      next = '/onboard'
    }
  }

  const supabase = createClient()

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) return NextResponse.redirect(`${origin}${next}`)
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash })
    if (!error) return NextResponse.redirect(`${origin}${next}`)
  }

  // Verification failed or the link was malformed/expired.
  return NextResponse.redirect(`${origin}/login?verifyError=1`)
}

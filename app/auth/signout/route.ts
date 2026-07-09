import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

// Server-side sign-out. Runs in a route handler so it can actually clear the
// Supabase auth cookies (a client-only signOut can leave stale cookies behind,
// which is why the app appeared to "stay logged in" after signing out). After
// clearing the session we redirect to /login with a full navigation, so
// middleware re-evaluates against the now-empty cookies.
async function signOutAndRedirect(req: NextRequest) {
  try {
    const supabase = createClient()
    // Revoke every session for this user, not just the current device.
    await supabase.auth.signOut({ scope: 'global' })
  } catch {
    // Even if revocation fails, still send the user to /login below.
  }
  return NextResponse.redirect(new URL('/login', req.url), { status: 303 })
}

export async function GET(req: NextRequest) {
  return signOutAndRedirect(req)
}

export async function POST(req: NextRequest) {
  return signOutAndRedirect(req)
}

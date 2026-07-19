import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

// Server-side sign-out. Runs in a route handler so it can actually clear the
// Supabase auth cookies (a client-only signOut can leave stale cookies behind,
// which is why the app appeared to "stay logged in" after signing out). After
// clearing the session we redirect with a full navigation, so middleware
// re-evaluates against the now-empty cookies.
//
// Destination defaults to /login (unchanged, backwards-compatible) but
// accepts an optional same-origin `next` so product-specific callers — e.g.
// the Vytal Individual shell — can send a signed-out user back to their own
// product's login instead of the Gym one. Restricted to a relative path so
// this can never become an open redirect.
async function signOutAndRedirect(req: NextRequest) {
  const requested = req.nextUrl.searchParams.get('next')
  const destination = requested && requested.startsWith('/') ? requested : '/login'
  try {
    const supabase = createClient()
    // Revoke every session for this user, not just the current device.
    await supabase.auth.signOut({ scope: 'global' })
  } catch {
    // Even if revocation fails, still send the user onward below.
  }
  return NextResponse.redirect(new URL(destination, req.url), { status: 303 })
}

export async function GET(req: NextRequest) {
  return signOutAndRedirect(req)
}

export async function POST(req: NextRequest) {
  return signOutAndRedirect(req)
}

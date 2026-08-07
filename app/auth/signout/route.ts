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
// Resolves `next` against the request origin and only accepts it if the
// resolved URL is still same-origin. A bare `startsWith('/')` check is not
// enough here: `next=//evil.com` also starts with '/' but `new URL('//evil.com', origin)`
// resolves to a different-origin absolute URL (protocol-relative), which would
// make this an open redirect if passed straight to NextResponse.redirect.
function resolveSameOriginRedirect(req: NextRequest, requested: string | null, fallback: string) {
  if (!requested) return fallback
  try {
    const resolved = new URL(requested, req.url)
    return resolved.origin === req.nextUrl.origin ? resolved.pathname + resolved.search : fallback
  } catch {
    return fallback
  }
}

async function signOutAndRedirect(req: NextRequest) {
  const requested = req.nextUrl.searchParams.get('next')
  const destination = resolveSameOriginRedirect(req, requested, '/login')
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

import { createServiceClient } from '@/lib/supabase/server'
import type { NextRequest } from 'next/server'

// Trusted-proxy client IP. We run on Vercel's edge network, which is the
// only reverse proxy in front of this app: it sets x-real-ip itself to the
// address it observed the connection from, and for x-forwarded-for it
// APPENDS that same observed address as the last entry in the header
// (standard proxy behaviour — each hop appends to the end of the list, it
// never rewrites earlier entries). A client can freely set its own
// x-forwarded-for header before the request reaches Vercel, so only the
// value Vercel itself added — x-real-ip, or failing that the *last*
// x-forwarded-for entry — can be trusted for rate limiting. The leftmost
// x-forwarded-for entry is exactly the part an attacker controls; it must
// never be used.
export function clientIp(req: NextRequest): string {
  const realIp = req.headers.get('x-real-ip')
  if (realIp) return realIp.trim()

  const fwd = req.headers.get('x-forwarded-for')
  if (fwd) {
    const hops = fwd.split(',').map(h => h.trim()).filter(Boolean)
    if (hops.length > 0) return hops[hops.length - 1]
  }

  // Local development / direct connections carry neither header.
  return 'unknown'
}

// Sliding-window rate limit backed by the rate_limits table so it works across
// serverless invocations. Returns true if the action is allowed (and records it),
// false if the caller has exceeded `max` events within `windowMs`.
// Fails open on any DB error so a limiter outage never blocks real users.
export async function checkRateLimit(bucket: string, max: number, windowMs: number): Promise<boolean> {
  try {
    const supabase = createServiceClient()
    const since = new Date(Date.now() - windowMs).toISOString()

    const { count, error } = await supabase
      .from('rate_limits')
      .select('*', { count: 'exact', head: true })
      .eq('bucket', bucket)
      .gte('created_at', since)

    if (error) return true // fail open
    if ((count || 0) >= max) return false

    await supabase.from('rate_limits').insert({ bucket })
    return true
  } catch {
    return true // fail open
  }
}

import { createServiceClient } from '@/lib/supabase/server'
import type { NextRequest } from 'next/server'

// Best-effort client IP from proxy headers (Vercel sets x-forwarded-for).
export function clientIp(req: NextRequest): string {
  const fwd = req.headers.get('x-forwarded-for')
  if (fwd) return fwd.split(',')[0].trim()
  return req.headers.get('x-real-ip') || 'unknown'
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

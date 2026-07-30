import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { purgeOldChatMessages } from '@/lib/services/retention'
import { isAuthorizedCronRequest } from '@/lib/individual/cronAuth'

// Phase 5 (Workout Reliability / Trainer Intelligence foundation) — same fix
// as /api/cron/evaluate-signals: this route was fully built but never
// invoked (POST + custom x-cron-secret only, and absent from vercel.json).
// Vercel Cron always sends a GET request with `Authorization: Bearer
// <CRON_SECRET>` — see lib/individual/cronAuth.ts. Both GET and POST are now
// supported, and it is now listed in vercel.json. Until this shipped,
// chat_messages was unbounded despite the 12-month retention target being
// fully implemented.
function authorized(req: NextRequest): boolean {
  return isAuthorizedCronRequest(
    { authorization: req.headers.get('authorization'), xCronSecret: req.headers.get('x-cron-secret') },
    process.env.CRON_SECRET,
  )
}

async function runChatRetention() {
  const supabase = createServiceClient()
  const result = await purgeOldChatMessages(supabase)

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 500 })
  }
  return NextResponse.json({ deletedCount: result.deletedCount, cutoff: result.cutoff })
}

export async function GET(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  return runChatRetention()
}

export async function POST(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  return runChatRetention()
}

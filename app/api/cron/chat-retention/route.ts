import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { purgeOldChatMessages } from '@/lib/services/retention'

// Same shared-secret pattern as the pre-existing /api/inactivity-check —
// reuses CRON_SECRET rather than introducing a second secret to manage.
//
// DEPLOYMENT REQUIREMENT (not met by this repository, same gap
// /api/inactivity-check already silently has): nothing in this codebase
// invokes this route on a schedule. A Vercel Cron job, Supabase scheduled
// Edge Function, or external scheduler must be configured to POST here
// periodically (e.g. daily) with the x-cron-secret header for the 12-month
// chat retention target to actually be enforced, rather than merely
// possible. Until that's configured, chat_messages remains unbounded.
export async function POST(req: NextRequest) {
  const cronSecret = req.headers.get('x-cron-secret')
  if (!cronSecret || cronSecret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const supabase = createServiceClient()
  const result = await purgeOldChatMessages(supabase)

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 500 })
  }
  return NextResponse.json({ deletedCount: result.deletedCount, cutoff: result.cutoff })
}

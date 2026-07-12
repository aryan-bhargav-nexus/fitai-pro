import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { logError } from '@/lib/error-logger'
import { evaluateMemberSignals } from '@/lib/services/signals'

// Same shared-secret pattern as /api/inactivity-check and
// /api/cron/chat-retention — reuses CRON_SECRET.
//
// DEPLOYMENT REQUIREMENT (not met by this repository, same gap the other
// two cron routes already have): nothing here schedules this route to run.
// A Vercel Cron job or equivalent must POST here periodically (daily is
// enough — attendance.inactive/bca.reassessment_overdue are both measured
// in whole days) for the two time-based signals to actually stay current
// for members who take no action. Event-triggered evaluation (checkin/
// attendance/BCA routes) already covers everything else without this.
export async function POST(req: NextRequest) {
  const cronSecret = req.headers.get('x-cron-secret')
  if (!cronSecret || cronSecret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const supabase = createServiceClient()

  // Only members with lifecycle_status='active' are ever candidates for
  // these two rules (both gate on it internally too — this just avoids
  // fetching/evaluating members who could never trigger).
  const { data: activeMembers, error } = await supabase
    .from('member_state')
    .select('member_id')
    .eq('lifecycle_status', 'active')

  if (error) {
    await logError('cron:evaluate-signals', error.message, { severity: 'error' })
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  let evaluated = 0
  const errors: string[] = []
  for (const row of activeMembers ?? []) {
    try {
      await evaluateMemberSignals(supabase, row.member_id, ['attendance.inactive', 'bca.reassessment_overdue'])
      evaluated++
    } catch (err) {
      errors.push(`${row.member_id}: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  return NextResponse.json({ candidateCount: activeMembers?.length ?? 0, evaluated, errors: errors.length ? errors : undefined })
}

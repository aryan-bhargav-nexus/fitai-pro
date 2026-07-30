import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { logError } from '@/lib/error-logger'
import { evaluateMemberSignals } from '@/lib/services/signals'
import { isAuthorizedCronRequest } from '@/lib/individual/cronAuth'

// Phase 5 (Workout Reliability / Trainer Intelligence foundation) — this
// route was fully built (Phase 8/9's signal engine) but never actually
// invoked: it only accepted POST + a custom x-cron-secret header, and
// vercel.json never listed it. Vercel Cron always sends a GET request with
// `Authorization: Bearer <CRON_SECRET>` (see lib/individual/cronAuth.ts's
// header comment, and the identical fix already applied to
// /api/cron/trial-reminders in Phase 7 Part 4) — so even adding this to
// vercel.json would have kept 401ing. Both GET (Vercel's real invocation)
// and POST (manual/external-scheduler invocation) are now supported, same
// as trial-reminders, and it is now listed in vercel.json. Without this,
// attendance.inactive/bca.reassessment_overdue — two of the Attention feed's
// most commercially important signals — could only ever fire for a member
// who happened to trigger some OTHER event-driven re-evaluation first.
function authorized(req: NextRequest): boolean {
  return isAuthorizedCronRequest(
    { authorization: req.headers.get('authorization'), xCronSecret: req.headers.get('x-cron-secret') },
    process.env.CRON_SECRET,
  )
}

async function runEvaluateSignals() {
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

export async function GET(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  return runEvaluateSignals()
}

export async function POST(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  return runEvaluateSignals()
}

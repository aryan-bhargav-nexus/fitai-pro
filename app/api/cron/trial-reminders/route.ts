import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { logError } from '@/lib/error-logger'
import { getPlan } from '@/lib/billing/plans'
import { shouldSendDay5Reminder, shouldSendDay6Reminder } from '@/lib/individual/trialState'
import { sendTrialDay5ReminderEmail, sendTrialDay6ReminderEmail } from '@/lib/resend'
import { isAuthorizedCronRequest } from '@/lib/individual/cronAuth'

// Phase 6 Part 9/10/11/12, reconciled to the 7-day trial by Phase 6.7 Part
// 7/8 — Day 5/6 trial reminders. Idempotent by construction:
// shouldSendDay5/6Reminder checks the *_reminder_sent_at column first, and
// this route sets it immediately after a successful send, before moving to
// the next profile — so a cron run that overlaps or repeats never
// double-sends.
//
// `profile.plan_tier` here is the SELECTED post-trial plan (Starter/Pro/
// Elite) — never the in-trial entitlement, which is always Starter (Phase
// 6.7 Part 4). The reminder email must say both explicitly.
//
// Phase 7 Part 4 — this repo deploys to Vercel (README "Step 10 — Deploy to
// Vercel"). Vercel Cron invokes a route with a GET request and, when a
// `CRON_SECRET` env var exists on the project, automatically attaches
// `Authorization: Bearer <CRON_SECRET>` — it does NOT send a custom
// `x-cron-secret` header, and does NOT send a POST. The route previously
// only accepted POST + x-cron-secret, so a native `vercel.json` cron
// configuration could never have authenticated against it. Both GET
// (Vercel's real invocation) and POST (manual/external-scheduler
// invocation, e.g. a curl health check or a non-Vercel scheduler) are now
// supported, and authorization accepts EITHER header — whichever the
// caller actually sends — so the manual `x-cron-secret` path documented for
// this codebase's other cron routes keeps working unchanged alongside it.
// See lib/individual/cronAuth.ts for the pure, unit-tested check itself.
function authorized(req: NextRequest): boolean {
  return isAuthorizedCronRequest(
    { authorization: req.headers.get('authorization'), xCronSecret: req.headers.get('x-cron-secret') },
    process.env.CRON_SECRET,
  )
}

async function runTrialReminders() {
  const supabase = createServiceClient()
  const now = new Date()

  const { data: trialing, error } = await supabase
    .from('profiles')
    .select('id, name, email, plan_tier, trial_ends_at, day_5_reminder_sent_at, day_6_reminder_sent_at, subscription_status')
    .eq('subscription_status', 'trialing')
    .eq('audience', 'individual')

  if (error) {
    await logError('cron:trial-reminders', error.message, { severity: 'error' })
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  let day5Sent = 0
  let day6Sent = 0
  const errors: string[] = []

  for (const profile of trialing ?? []) {
    const selectedPlan = getPlan(profile.plan_tier)
    if (!selectedPlan || !profile.email || !profile.trial_ends_at) continue
    const chargeDate = new Date(profile.trial_ends_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
    const firstName = (profile.name || 'there').split(' ')[0]

    try {
      if (shouldSendDay5Reminder(profile as never, now)) {
        await sendTrialDay5ReminderEmail({ to: profile.email, firstName, selectedPlanLabel: selectedPlan.label, selectedPriceInr: selectedPlan.priceInr, chargeDate })
        await supabase.from('profiles').update({ day_5_reminder_sent_at: now.toISOString() }).eq('id', profile.id)
        day5Sent++
      } else if (shouldSendDay6Reminder(profile as never, now)) {
        await sendTrialDay6ReminderEmail({ to: profile.email, firstName, selectedPlanLabel: selectedPlan.label, selectedPriceInr: selectedPlan.priceInr, chargeDate })
        await supabase.from('profiles').update({ day_6_reminder_sent_at: now.toISOString() }).eq('id', profile.id)
        day6Sent++
      }
    } catch (err) {
      errors.push(profile.id)
      await logError('cron:trial-reminders:send', err, { severity: 'warning', memberId: profile.id })
    }
  }

  return NextResponse.json({ evaluated: trialing?.length ?? 0, day5Sent, day6Sent, errors })
}

// Vercel Cron's actual invocation method — see vercel.json.
export async function GET(req: NextRequest) {
  if (!authorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  return runTrialReminders()
}

// Preserved for manual invocation / non-Vercel schedulers.
export async function POST(req: NextRequest) {
  if (!authorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  return runTrialReminders()
}

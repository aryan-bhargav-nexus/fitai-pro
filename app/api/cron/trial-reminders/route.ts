import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { logError } from '@/lib/error-logger'
import { getPlan } from '@/lib/billing/plans'
import { shouldSendDay13Reminder, shouldSendDay14Reminder } from '@/lib/individual/trialState'
import { sendTrialDay13ReminderEmail, sendTrialDay14ReminderEmail } from '@/lib/resend'

// Phase 6 Part 9/10/11/12 — Day 13/14 trial reminders. Same shared-secret
// pattern as every other cron route in this codebase (checkRateLimit's
// sibling convention — see /api/cron/evaluate-signals, /api/cron/chat-retention,
// /api/inactivity-check). Idempotent by construction: shouldSendDay13/14Reminder
// checks the *_reminder_sent_at column first, and this route sets it
// immediately after a successful send, before moving to the next profile —
// so a cron run that overlaps or repeats never double-sends.
//
// DEPLOYMENT REQUIREMENT (same class of gap the other cron routes already
// have): nothing in this repository schedules this route to run. A Vercel
// Cron job (or equivalent) must POST here at least once daily, with the
// x-cron-secret header, for Day 13/14 reminders to actually go out.
export async function POST(req: NextRequest) {
  const cronSecret = req.headers.get('x-cron-secret')
  if (!cronSecret || cronSecret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const supabase = createServiceClient()
  const now = new Date()

  const { data: trialing, error } = await supabase
    .from('profiles')
    .select('id, name, email, plan_tier, trial_ends_at, day_13_reminder_sent_at, day_14_reminder_sent_at, subscription_status')
    .eq('subscription_status', 'trialing')
    .eq('audience', 'individual')

  if (error) {
    await logError('cron:trial-reminders', error.message, { severity: 'error' })
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  let day13Sent = 0
  let day14Sent = 0
  const errors: string[] = []

  for (const profile of trialing ?? []) {
    const plan = getPlan(profile.plan_tier)
    if (!plan || !profile.email || !profile.trial_ends_at) continue
    const chargeDate = new Date(profile.trial_ends_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
    const firstName = (profile.name || 'there').split(' ')[0]

    try {
      if (shouldSendDay13Reminder(profile as never, now)) {
        await sendTrialDay13ReminderEmail({ to: profile.email, firstName, planLabel: plan.label, priceInr: plan.priceInr, chargeDate })
        await supabase.from('profiles').update({ day_13_reminder_sent_at: now.toISOString() }).eq('id', profile.id)
        day13Sent++
      } else if (shouldSendDay14Reminder(profile as never, now)) {
        await sendTrialDay14ReminderEmail({ to: profile.email, firstName, planLabel: plan.label, priceInr: plan.priceInr, chargeDate })
        await supabase.from('profiles').update({ day_14_reminder_sent_at: now.toISOString() }).eq('id', profile.id)
        day14Sent++
      }
    } catch (err) {
      errors.push(profile.id)
      await logError('cron:trial-reminders:send', err, { severity: 'warning', memberId: profile.id })
    }
  }

  return NextResponse.json({ evaluated: trialing?.length ?? 0, day13Sent, day14Sent, errors })
}

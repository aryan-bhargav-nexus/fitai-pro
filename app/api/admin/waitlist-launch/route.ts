import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { logError } from '@/lib/error-logger'
import { sendLaunchAnnouncementEmail } from '@/lib/resend'
import { getEligibleRecipients, type WaitlistRow } from '@/lib/individual/waitlistLaunch'

// Vytal Individual waitlist launch-announcement system — Phase 6.5 Part 14.
// Prepared, NOT sent. Nothing in this codebase calls this route
// automatically (no cron, no deploy hook, no onboarding trigger) — it only
// ever runs when an authenticated super_admin calls it directly, and a real
// send additionally requires `mode: 'send'` AND `confirm: true` in the
// request body, so a stray/scripted call can never trigger a real send by
// accident.
//
// GET  -> preview: eligible recipient count, no email sent, no DB write.
// POST { mode: 'test', testEmail } -> sends ONE email to testEmail only;
//   never touches the waitlist table.
// POST { mode: 'send', confirm: true } -> the real, one-time production
//   send. Idempotent and retry-safe: each recipient's launch_email_sent_at
//   is set immediately after THEIR successful send, before moving to the
//   next recipient, so a run that fails partway through (timeout, crash,
//   Resend outage) can simply be re-invoked and will only email whoever
//   is still unsent.

async function requireSuperAdmin() {
  const userSupabase = createClient()
  const { data: { user } } = await userSupabase.auth.getUser()
  if (!user) return null
  const supabase = createServiceClient()
  const { data: profile } = await supabase.from('profiles').select('role').eq('user_id', user.id).eq('is_primary', true).single()
  if (profile?.role !== 'super_admin') return null
  return supabase
}

export async function GET() {
  const supabase = await requireSuperAdmin()
  if (!supabase) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data, error } = await supabase
    .from('individual_waitlist')
    .select('id, email, first_name, status, launch_email_sent_at, unsubscribed_at')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const rows = (data || []) as WaitlistRow[]
  const eligible = getEligibleRecipients(rows)
  const alreadySent = rows.filter(r => r.launch_email_sent_at).length

  return NextResponse.json({
    mode: 'preview',
    totalOnList: rows.length,
    alreadySent,
    eligibleToSend: eligible.length,
    sampleEmails: eligible.slice(0, 5).map(r => r.email),
  })
}

const BODY = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('test'), testEmail: z.string().email() }),
  z.object({ mode: z.literal('send'), confirm: z.literal(true) }),
])

export async function POST(req: NextRequest) {
  const supabase = await requireSuperAdmin()
  if (!supabase) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const parsed = BODY.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid request. mode must be "test" (with testEmail) or "send" (with confirm: true).' }, { status: 400 })
  }

  if (parsed.data.mode === 'test') {
    try {
      await sendLaunchAnnouncementEmail({ to: parsed.data.testEmail, firstName: 'there' })
    } catch (err) {
      await logError('admin:waitlist-launch:test', err, { severity: 'error' })
      return NextResponse.json({ error: 'Could not send the test email.' }, { status: 500 })
    }
    return NextResponse.json({ mode: 'test', sentTo: parsed.data.testEmail })
  }

  // mode === 'send' — the real, one-time production send.
  const { data, error } = await supabase
    .from('individual_waitlist')
    .select('id, email, first_name, status, launch_email_sent_at, unsubscribed_at')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const recipients = getEligibleRecipients((data || []) as WaitlistRow[])

  let sent = 0
  const failed: string[] = []
  for (const r of recipients) {
    try {
      await sendLaunchAnnouncementEmail({ to: r.email, firstName: r.first_name })
      await supabase.from('individual_waitlist').update({ launch_email_sent_at: new Date().toISOString() }).eq('id', r.id)
      sent++
    } catch (err) {
      failed.push(r.email)
      await logError('admin:waitlist-launch:send', err, { severity: 'error', context: { email: r.email } })
    }
  }

  return NextResponse.json({ mode: 'send', attempted: recipients.length, sent, failed })
}

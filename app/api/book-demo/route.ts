import { NextRequest, NextResponse } from 'next/server'
import { sendDemoRequestEmail, sendDemoConfirmationEmail } from '@/lib/resend'
import { logError } from '@/lib/error-logger'
import { checkRateLimit, clientIp } from '@/lib/rate-limit'
import { createServiceClient } from '@/lib/supabase/server'
import { captureServerEvent } from '@/lib/services/analytics'
import { POSTHOG_EVENTS } from '@/lib/events/posthogRegistry'

// Website Phase 9 — the new site's own Book a Demo submission endpoint.
// Insert-first, notify-second: the lead is durably stored in demo_requests
// before any email is attempted, so a Resend outage or bad API key can
// never lose a submitted lead. Founder-notification failures are escalated
// (critical) since a silent miss there means a lead nobody follows up on;
// the prospect confirmation email is best-effort and never blocks success.
const s = (v: unknown) => String(v ?? '').trim().slice(0, 2000)

export async function POST(req: NextRequest) {
  try {
    const allowed = await checkRateLimit(`book-demo:${clientIp(req)}`, 5, 60 * 60 * 1000)
    if (!allowed) {
      return NextResponse.json(
        { error: 'Too many submissions. Please try again in a little while.' },
        { status: 429 }
      )
    }

    const body = await req.json().catch(() => ({}))
    const name = s(body.name)
    const email = s(body.email)
    const gymName = s(body.gymName)
    const memberCount = s(body.memberCount)
    const role = s(body.role)
    const phone = s(body.phone)
    const currentSoftware = s(body.currentSoftware)
    const message = s(body.message)

    if (!name || !email || !gymName || !memberCount) {
      return NextResponse.json(
        { error: 'Name, work email, gym name and approximate member count are required.' },
        { status: 400 }
      )
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 })
    }
    // Honeypot — a real visitor never fills a field named this way; a bot
    // submitting every field will. Silently accept (no signal to the bot)
    // rather than storing or emailing anything.
    if (s(body.website)) {
      return NextResponse.json({ success: true })
    }

    const supabase = createServiceClient()
    const { data: lead, error: insertError } = await supabase
      .from('demo_requests')
      .insert({
        name,
        email,
        gym_name: gymName,
        member_count: memberCount,
        role: role || null,
        phone: phone || null,
        current_software: currentSoftware || null,
        message: message || null,
      })
      .select('id')
      .single()

    if (insertError || !lead) {
      throw new Error(`Failed to store demo request: ${insertError?.message || 'unknown error'}`)
    }

    try {
      await sendDemoRequestEmail({ name, email, gymName, memberCount, role, phone, currentSoftware, message })
      await supabase.from('demo_requests').update({ notified_at: new Date().toISOString() }).eq('id', lead.id)
    } catch (notifyErr) {
      // The lead is already safely stored — a founder-notification miss is
      // still critical (nobody follows up otherwise) but must not fail the request.
      await logError('book-demo:notify', notifyErr, { severity: 'critical', context: { leadId: lead.id } })
    }

    try {
      await sendDemoConfirmationEmail({ name, email, gymName })
    } catch (confirmErr) {
      await logError('book-demo:confirm', confirmErr, { severity: 'warning', context: { leadId: lead.id } })
    }

    await captureServerEvent({ event: POSTHOG_EVENTS.DemoBooked, distinctId: lead.id })

    return NextResponse.json({ success: true })
  } catch (err) {
    await logError('book-demo', err, { severity: 'error' })
    return NextResponse.json(
      { error: 'Could not submit right now. Please try again, or email get.vital.ai@gmail.com.' },
      { status: 500 }
    )
  }
}

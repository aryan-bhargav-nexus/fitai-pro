import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { logError } from '@/lib/error-logger'
import { checkRateLimit, clientIp } from '@/lib/rate-limit'
import { sendIndividualWaitlistNotification, sendIndividualWaitlistConfirmation } from '@/lib/resend'

// Vytal Individual private-beta waitlist submission endpoint. Mirrors
// app/api/book-demo/route.ts: insert-first, notify-second, so a Resend
// outage can never lose a signup. Duplicate emails (unique index on
// lower(email)) are treated as a no-op success rather than an error —
// the visitor still sees the success screen, but no second row or second
// pair of emails is created.
const s = (v: unknown) => String(v ?? '').trim().slice(0, 2000)

export async function POST(req: NextRequest) {
  try {
    const allowed = await checkRateLimit(`individual-waitlist:${clientIp(req)}`, 5, 60 * 60 * 1000)
    if (!allowed) {
      return NextResponse.json(
        { error: 'Too many submissions. Please try again in a little while.' },
        { status: 429 }
      )
    }

    const body = await req.json().catch(() => ({}))
    const firstName = s(body.firstName)
    const lastName = s(body.lastName)
    const email = s(body.email).toLowerCase()
    const fitnessGoal = s(body.fitnessGoal)
    const currentGym = s(body.currentGym)
    const country = s(body.country)
    const marketingConsent = body.marketingConsent === true

    if (!firstName || !lastName || !email || !fitnessGoal || !country) {
      return NextResponse.json(
        { error: 'First name, last name, email, fitness goal and country are required.' },
        { status: 400 }
      )
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 })
    }
    if (!marketingConsent) {
      return NextResponse.json({ error: 'Please agree to receive updates to join the waitlist.' }, { status: 400 })
    }
    // Honeypot — a real visitor never fills a field named this way; a bot
    // submitting every field will. Silently accept (no signal to the bot)
    // rather than storing or emailing anything.
    if (s(body.website)) {
      return NextResponse.json({ success: true })
    }

    const supabase = createServiceClient()
    const { data: entry, error: insertError } = await supabase
      .from('individual_waitlist')
      .insert({
        first_name: firstName,
        last_name: lastName,
        email,
        fitness_goal: fitnessGoal,
        current_gym: currentGym || null,
        country,
        marketing_consent: marketingConsent,
        source: 'individual_page',
        ip_address: clientIp(req),
        user_agent: s(req.headers.get('user-agent')).slice(0, 500) || null,
      })
      .select('id')
      .single()

    if (insertError || !entry) {
      // Unique-violation on email = already on the list; treat as success.
      if (insertError?.message?.toLowerCase().includes('duplicate')) {
        return NextResponse.json({ success: true })
      }
      throw new Error(`Failed to store waitlist signup: ${insertError?.message || 'unknown error'}`)
    }

    try {
      await sendIndividualWaitlistNotification({ firstName, lastName, email, fitnessGoal, currentGym, country })
    } catch (notifyErr) {
      await logError('individual-waitlist:notify', notifyErr, { severity: 'critical', context: { entryId: entry.id } })
    }

    try {
      await sendIndividualWaitlistConfirmation({ firstName, email })
    } catch (confirmErr) {
      await logError('individual-waitlist:confirm', confirmErr, { severity: 'warning', context: { entryId: entry.id } })
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    await logError('individual-waitlist', err, { severity: 'error' })
    return NextResponse.json(
      { error: 'Could not submit right now. Please try again, or email get.vital.ai@gmail.com.' },
      { status: 500 }
    )
  }
}

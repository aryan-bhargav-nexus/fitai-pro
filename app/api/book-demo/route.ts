import { NextRequest, NextResponse } from 'next/server'
import { sendDemoRequestEmail } from '@/lib/resend'
import { logError } from '@/lib/error-logger'
import { checkRateLimit, clientIp } from '@/lib/rate-limit'

// Website Phase 9 — the new site's own Book a Demo submission endpoint.
// Deliberately mirrors app/api/founding-partner/route.ts's exact pattern
// (same rate-limit shape, same manual validation style, same truncation,
// same error fallback) rather than inventing a new validation approach —
// and reuses 100% pre-existing infrastructure: `checkRateLimit` (the
// existing `rate_limits` table), `sendDemoRequestEmail` (lib/resend.ts —
// already written, already pointed at the real verified inbox, but never
// previously wired to any route or page). No new dependency, no new
// database table, no new environment variable.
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
    // rather than sending the email through.
    if (s(body.website)) {
      return NextResponse.json({ success: true })
    }

    await sendDemoRequestEmail({
      name,
      email,
      gymName,
      memberCount,
      role: s(body.role),
      phone: s(body.phone),
      currentSoftware: s(body.currentSoftware),
      message: s(body.message),
    })

    return NextResponse.json({ success: true })
  } catch (err) {
    await logError('book-demo', err, { severity: 'error' })
    return NextResponse.json(
      { error: 'Could not submit right now. Please try again, or email get.vital.ai@gmail.com.' },
      { status: 500 }
    )
  }
}

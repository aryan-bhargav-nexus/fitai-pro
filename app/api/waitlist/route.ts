import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { logError } from '@/lib/error-logger'
import { checkRateLimit, clientIp } from '@/lib/rate-limit'

const VALID = ['gyms', 'trainers', 'academies', 'individuals']

export async function POST(req: NextRequest) {
  try {
    // Throttle waitlist signups: 10/IP/hour.
    if (!(await checkRateLimit(`waitlist:${clientIp(req)}`, 10, 60 * 60 * 1000))) {
      return NextResponse.json({ error: 'Too many requests. Please try again later.' }, { status: 429 })
    }

    const { name, email, audience } = await req.json()

    if (!email || typeof email !== 'string' || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      return NextResponse.json({ error: 'A valid email is required' }, { status: 400 })
    }
    const aud = VALID.includes(audience) ? audience : 'individuals'

    const supabase = createServiceClient()
    const { error } = await supabase.from('waitlist').insert({
      name: (name || '').toString().slice(0, 120) || null,
      email: email.toLowerCase().slice(0, 200),
      audience: aud,
    })

    // Unique-violation = already on the list; treat as success.
    if (error && !error.message.toLowerCase().includes('duplicate')) {
      await logError('waitlist', error.message, { severity: 'warning', context: { audience: aud } })
      return NextResponse.json({ error: 'Could not join the waitlist. Please try again.' }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    await logError('waitlist', err, { severity: 'warning' })
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

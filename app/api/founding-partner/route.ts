import { NextRequest, NextResponse } from 'next/server'
import { sendFoundingPartnerEmail } from '@/lib/resend'
import { logError } from '@/lib/error-logger'
import { checkRateLimit, clientIp } from '@/lib/rate-limit'

const s = (v: unknown) => String(v ?? '').trim().slice(0, 2000)

export async function POST(req: NextRequest) {
  try {
    const allowed = await checkRateLimit(`founding-partner:${clientIp(req)}`, 5, 60 * 60 * 1000)
    if (!allowed) {
      return NextResponse.json(
        { error: 'Too many submissions. Please try again in a little while.' },
        { status: 429 }
      )
    }

    const body = await req.json().catch(() => ({}))
    const name = s(body.name)
    const email = s(body.email)

    if (!name || !email) {
      return NextResponse.json({ error: 'Name and email are required.' }, { status: 400 })
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 })
    }

    await sendFoundingPartnerEmail({
      name,
      email,
      businessName: s(body.businessName),
      businessType: s(body.businessType),
      city: s(body.city),
      count: s(body.count),
      phone: s(body.phone),
      message: s(body.message),
    })

    return NextResponse.json({ success: true })
  } catch (err) {
    await logError('founding-partner', err, { severity: 'error' })
    return NextResponse.json(
      { error: 'Could not submit right now. Please try again, or email get.vital.ai@gmail.com.' },
      { status: 500 }
    )
  }
}

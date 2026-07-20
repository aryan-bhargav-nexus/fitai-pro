import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { checkRateLimit } from '@/lib/rate-limit'
import { logError } from '@/lib/error-logger'
import { selectNextCheckinQuestion } from '@/lib/individual/checkinEligibility'
import { CHECKIN_QUESTIONS, normalizeCheckinResponse, type CheckinDomain } from '@/lib/individual/checkinQuestions'
import { resolveVyraAccess, vyraAccessDeniedResponse } from '@/lib/individual/vyraAccess'

// Vytal Individual's adaptive check-in (Phase 4 Part 15-17). GET returns the
// single next eligible question (or null — never more than one at a time,
// and never if the cadence window hasn't elapsed). POST records a response;
// eligibility is re-checked server-side, not trusted from the client.
//
// Phase 7 Part 2: gated on resolveVyraAccess (audience AND current
// entitlement), never on audience alone.

export async function GET() {
  try {
    const userSupabase = createClient()
    const { data: { user } } = await userSupabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const service = createServiceClient()
    const access = await resolveVyraAccess(service, user.id)
    if (!access.allowed) {
      const { body, status } = vyraAccessDeniedResponse(access)
      return NextResponse.json(body, { status })
    }
    const profile = access.profile!

    const question = await selectNextCheckinQuestion(service, profile.id)
    return NextResponse.json({ question })
  } catch (err) {
    await logError('vyra-checkin:get', err, { severity: 'error' })
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

const SUBMIT_SCHEMA = z.object({
  domain: z.enum(['recovery', 'sleep', 'training_adherence', 'nutrition_adherence', 'session_difficulty', 'fatigue', 'schedule', 'enjoyment', 'equipment']),
  response: z.string().min(1).max(500),
})

export async function POST(req: NextRequest) {
  try {
    const userSupabase = createClient()
    const { data: { user } } = await userSupabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const service = createServiceClient()
    const access = await resolveVyraAccess(service, user.id)
    if (!access.allowed) {
      const { body, status } = vyraAccessDeniedResponse(access)
      return NextResponse.json(body, { status })
    }
    const profile = access.profile!

    if (!(await checkRateLimit(`vyra-checkin:${profile.id}`, 10, 60 * 60 * 1000))) {
      return NextResponse.json({ error: 'Too many check-ins. Please try again later.' }, { status: 429 })
    }

    const parsed = SUBMIT_SCHEMA.safeParse(await req.json().catch(() => null))
    if (!parsed.success) return NextResponse.json({ error: 'Invalid check-in submission.' }, { status: 400 })

    // Re-derive eligibility server-side rather than trusting that the
    // client only submits what GET actually offered.
    const eligibleQuestion = await selectNextCheckinQuestion(service, profile.id)
    if (!eligibleQuestion || eligibleQuestion.domain !== parsed.data.domain) {
      return NextResponse.json({ error: 'That check-in is not currently eligible.' }, { status: 409 })
    }

    const question = CHECKIN_QUESTIONS[parsed.data.domain as CheckinDomain]
    const normalizedScore = normalizeCheckinResponse(question, parsed.data.response)

    const { error: insertError } = await service.from('individual_checkins').insert({
      member_id: profile.id, domain: parsed.data.domain, question_id: question.questionId,
      response: parsed.data.response, normalized_score: normalizedScore,
    })
    if (insertError) return NextResponse.json({ error: 'Could not save your check-in.' }, { status: 500 })

    return NextResponse.json({ success: true })
  } catch (err) {
    await logError('vyra-checkin:post', err, { severity: 'error' })
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

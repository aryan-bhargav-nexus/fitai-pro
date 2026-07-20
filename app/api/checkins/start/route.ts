import { NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { logError } from '@/lib/error-logger'
import { checkRateLimit } from '@/lib/rate-limit'
import { computeEligibility } from '@/lib/checkins/eligibility'
import { emitMemberEvent } from '@/lib/services/events'
import { applyEventToMemberState } from '@/lib/services/memberState'

// Idempotent create-or-resume: a page refresh or a second device hitting
// this must return the SAME in-progress check-in, never create a second one.
export async function POST() {
  try {
    const userSupabase = createClient()
    const { data: { user: requestingUser } } = await userSupabase.auth.getUser()
    if (!requestingUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    if (!(await checkRateLimit(`checkin-start:${requestingUser.id}`, 20, 60 * 60 * 1000))) {
      return NextResponse.json({ error: 'Too many requests. Please try again later.' }, { status: 429 })
    }

    const supabase = createServiceClient()
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id, gym_id')
      .eq('user_id', requestingUser.id)
      .eq('is_primary', true)
      .single()
    if (profileError || !profile) return NextResponse.json({ error: 'Profile not found' }, { status: 404 })

    // Resume: an in-progress check-in already exists — return it unchanged.
    const { data: existing } = await supabase
      .from('weekly_checkins')
      .select('id, started_at')
      .eq('member_id', profile.id)
      .is('completed_at', null)
      .maybeSingle()
    if (existing) return NextResponse.json({ success: true, checkin: existing, resumed: true })

    const { data: state } = await supabase
      .from('member_state')
      .select('last_plan_generated_at, last_checkin_at')
      .eq('member_id', profile.id)
      .maybeSingle()

    const eligibility = computeEligibility({
      lastPlanGeneratedAt: state?.last_plan_generated_at ?? null,
      lastCheckinAt: state?.last_checkin_at ?? null,
    })
    if (!eligibility.eligible) {
      return NextResponse.json({ error: 'You are not yet eligible for a weekly check-in.', nextDueAt: eligibility.nextDueAt }, { status: 400 })
    }

    const { data: created, error: createError } = await supabase
      .from('weekly_checkins')
      .insert({ member_id: profile.id, gym_id: profile.gym_id })
      .select('id, started_at')
      .single()

    if (createError) {
      // A race with another request/device — the partial unique index
      // caught it. Fetch and return the winner rather than erroring.
      if (createError.code === '23505') {
        const { data: winner } = await supabase
          .from('weekly_checkins')
          .select('id, started_at')
          .eq('member_id', profile.id)
          .is('completed_at', null)
          .maybeSingle()
        if (winner) return NextResponse.json({ success: true, checkin: winner, resumed: true })
      }
      await logError('checkins:start', createError.message, { severity: 'error', context: { memberId: profile.id } })
      return NextResponse.json({ error: 'Could not start check-in: ' + createError.message }, { status: 500 })
    }

    const emitResult = await emitMemberEvent(supabase, {
      eventType: 'checkin.started',
      memberId: profile.id,
      gymId: profile.gym_id,
      payload: { weekly_checkin_id: created.id },
      actorType: 'member',
      actorId: profile.id,
      source: 'checkin-service',
    })
    if (emitResult.ok && !emitResult.duplicate) {
      await applyEventToMemberState(supabase, {
        id: emitResult.event.id,
        member_id: profile.id,
        gym_id: profile.gym_id,
        event_type: 'checkin.started',
        event_data: emitResult.event.event_data,
        occurred_at: emitResult.event.occurred_at,
      })
    }

    return NextResponse.json({ success: true, checkin: created, resumed: false })
  } catch (err) {
    await logError('checkins:start', err, { severity: 'error' })
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Internal server error' }, { status: 500 })
  }
}

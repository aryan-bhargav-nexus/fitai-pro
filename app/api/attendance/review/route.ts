import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { reviewCheckIn } from '@/lib/services/attendance'
import { updateStreak, checkAndAwardBadges } from '@/lib/services/gamification'
import { refreshScoreCache } from '@/lib/services/score'
import { emitMemberEvent } from '@/lib/services/events'
import { applyEventToMemberState } from '@/lib/services/memberState'
import { evaluateMemberSignals } from '@/lib/services/signals'
import { evaluateMemberMemories } from '@/lib/services/memberMemory'
import { logError } from '@/lib/error-logger'
import { captureServerEvent } from '@/lib/services/analytics'
import { POSTHOG_EVENTS } from '@/lib/events/posthogRegistry'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
)

// Gym owner / trainer approves or rejects a member's check-in request.
export async function POST(req: NextRequest) {
  const authHeader = req.headers.get('Authorization')
  if (!authHeader) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const token = authHeader.replace('Bearer ', '')
  const { data: { user }, error: authError } = await supabase.auth.getUser(token)
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role, gym_id')
    .eq('user_id', user.id)
    .eq('is_primary', true)
    .single()

  if (!profile || !['gym_owner', 'trainer'].includes(profile.role)) {
    return NextResponse.json({ error: 'Only gym staff can review check-ins' }, { status: 403 })
  }

  const { requestId, decision } = (await req.json().catch(() => ({}))) as {
    requestId?: string
    decision?: 'approve' | 'reject'
  }
  if (!requestId || (decision !== 'approve' && decision !== 'reject')) {
    return NextResponse.json({ error: 'requestId and decision (approve|reject) are required' }, { status: 400 })
  }

  const result = await reviewCheckIn(supabase, requestId, profile as { id: string; role: 'gym_owner' | 'trainer'; gym_id: string }, profile.gym_id, decision)
  if (!result.success) return NextResponse.json({ error: result.error }, { status: result.error === 'Forbidden' ? 403 : 400 })

  // Approved check-ins drive streaks, badges and the Vytal Score (fire-and-forget,
  // pre-existing behaviour — unchanged by Phase 1). The member event + state
  // update are awaited (not fire-and-forget) so a genuine failure is logged
  // via error_logs rather than only ever reaching the server console.
  if (result.approved && result.memberId) {
    const memberId = result.memberId
    Promise.all([
      updateStreak(supabase, memberId),
      checkAndAwardBadges(supabase, memberId, profile.gym_id),
      refreshScoreCache(supabase, memberId),
    ]).catch(err => console.error('[attendance/review] side effects failed:', err))

    const editorActorType = profile.role === 'trainer' ? 'trainer' : 'owner'
    const emitResult = await emitMemberEvent(supabase, {
      eventType: 'attendance.checked_in',
      memberId,
      gymId: profile.gym_id,
      payload: {
        attendance_log_id: requestId,
        check_in_date: result.checkInDate || new Date().toISOString().slice(0, 10),
        method: (result.method as 'qr' | 'manual' | 'request') || 'request',
      },
      actorType: editorActorType,
      actorId: profile.id,
      source: 'attendance-service',
    })
    if (emitResult.ok && !emitResult.duplicate) {
      await applyEventToMemberState(supabase, {
        id: emitResult.event.id,
        member_id: memberId,
        gym_id: profile.gym_id,
        event_type: 'attendance.checked_in',
        event_data: emitResult.event.event_data,
        occurred_at: emitResult.event.occurred_at,
      })
      await evaluateMemberSignals(supabase, memberId, [
        'attendance.inactive', 'attendance.declining', 'consistency.positive',
      ]).catch(err => logError('signals:attendance-trigger', err, { severity: 'warning', memberId }))
      await evaluateMemberMemories(supabase, memberId)
        .catch(err => logError('memory:attendance-trigger', err, { severity: 'warning', memberId }))
      await captureServerEvent({
        event: POSTHOG_EVENTS.AttendanceCheckedIn,
        distinctId: user.id,
        properties: { gym_id: profile.gym_id, member_id: memberId },
      })
    }
  }

  return NextResponse.json({ success: true, approved: result.approved })
}

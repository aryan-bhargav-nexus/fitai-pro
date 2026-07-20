import { NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { logError } from '@/lib/error-logger'
import { computeEligibility } from '@/lib/checkins/eligibility'

// Self-service only — no memberId is ever accepted from the client. Returns
// eligibility, any in-progress check-in (for resume), and the last completed one.
export async function GET() {
  try {
    const userSupabase = createClient()
    const { data: { user: requestingUser } } = await userSupabase.auth.getUser()
    if (!requestingUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const supabase = createServiceClient()
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id, gym_id')
      .eq('user_id', requestingUser.id)
      .eq('is_primary', true)
      .single()
    if (profileError || !profile) return NextResponse.json({ error: 'Profile not found' }, { status: 404 })

    const [stateRes, inProgressRes, lastCompletedRes] = await Promise.all([
      supabase.from('member_state').select('last_plan_generated_at, last_checkin_at').eq('member_id', profile.id).maybeSingle(),
      supabase.from('weekly_checkins').select('id, started_at').eq('member_id', profile.id).is('completed_at', null).maybeSingle(),
      supabase
        .from('weekly_checkins')
        .select('id, completed_at, energy_score, recovery_score, soreness_score, workout_difficulty_score, nutrition_adherence_score')
        .eq('member_id', profile.id)
        .not('completed_at', 'is', null)
        .order('completed_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ])

    const state = stateRes.data as { last_plan_generated_at: string | null; last_checkin_at: string | null } | null
    const eligibility = computeEligibility({
      lastPlanGeneratedAt: state?.last_plan_generated_at ?? null,
      lastCheckinAt: state?.last_checkin_at ?? null,
    })

    return NextResponse.json({
      eligible: eligibility.eligible,
      firstEligibleAt: eligibility.firstEligibleAt,
      nextDueAt: eligibility.nextDueAt,
      inProgress: inProgressRes.data ?? null,
      lastCompleted: lastCompletedRes.data ?? null,
    })
  } catch (err) {
    await logError('checkins:current', err, { severity: 'error' })
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Internal server error' }, { status: 500 })
  }
}

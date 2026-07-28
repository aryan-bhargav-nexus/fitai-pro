import { redirect } from 'next/navigation'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import MemberDashboardClient from './MemberDashboardClient'
import { getAttendanceStats } from '@/lib/services/attendance'
import { getOrComputeScore } from '@/lib/services/score'
import { getActiveWorkout } from '@/lib/services/workout'
import { safeParseGymWorkoutPlan } from '@/lib/gym/planSchema'

export default async function MemberDashboardPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  // DB foreign keys reference profiles.id, so resolve it from the auth user id first
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('user_id', user.id)
    .eq('is_primary', true)
    .single()

  if (!profile) redirect('/login')
  if (profile.role === 'super_admin') redirect('/admin')
  if (profile.role === 'gym_owner' || profile.role === 'trainer') redirect('/gym-dashboard')
  if (profile.role !== 'member') redirect('/login')
  // Product-separation guard (Phase 1): this dashboard is Gym-context only —
  // it renders gym-only widgets (attendance/check-in requests) that assume a
  // gym_id and produce nonsensical copy for an account with none. An
  // Individual-audience member is sent to their own shell instead, so an old
  // bookmark or stale link can never strand an Individual account inside the
  // Gym member experience.
  if (profile.audience === 'individual') redirect('/individual/app')

  const serviceClient = createServiceClient()
  const profileId = profile?.id

  // Phase 2E Part 11 — Gym member workout-logging entry point. Every role/
  // audience combination other than audience='gym' + role='member' has
  // already been redirected away above, so `profile.id` here is guaranteed
  // to be exactly the row getActiveWorkout(..., 'gym') itself would resolve
  // (Part 15 — never assumed via is_primary for the workout resolution
  // itself; that resolution happens inside the service layer, this is only
  // reading its result). Part 6 — a plan that isn't gym_v1 (or doesn't
  // parse) is a distinct, expected, non-error "not trackable yet" state,
  // never fuzzy-matched or silently upgraded.
  //
  // Perf — folded into the same batch below instead of a trailing awaited
  // call after it: this read has no dependency on any of the other four.
  const [inbodyRes, plansRes, historyRes, attendanceStats, score, active] = await Promise.all([
    supabase.from('inbody_reports').select('*').eq('member_id', profileId).order('created_at', { ascending: false }).limit(1).single(),
    supabase.from('plans').select('*').eq('member_id', profileId).eq('is_current', true).maybeSingle(),
    supabase.from('inbody_reports').select('*').eq('member_id', profileId).order('created_at', { ascending: true }),
    getAttendanceStats(serviceClient, profileId).catch(() => ({ totalCheckins: 0, checkinDates: [] as string[] })),
    getOrComputeScore(serviceClient, profileId).catch(() => null),
    getActiveWorkout(supabase, user.id, 'gym'),
  ])

  const hasActiveWorkout = !!(active.ok && active.data)
  const activeWorkoutDayLabel = active.ok && active.data ? active.data.session.source_day_label : null
  const workoutTrackingEnabled = !!plansRes.data?.workout_plan && !!safeParseGymWorkoutPlan(plansRes.data.workout_plan as string)

  return (
    <MemberDashboardClient
      profile={profile}
      inbody={inbodyRes.data}
      plans={plansRes.data}
      history={historyRes.data || []}
      userId={user.id}
      isFree={(profile as { plan_tier?: string } | null)?.plan_tier === 'free'}
      attendanceCount={attendanceStats.totalCheckins}
      recentDates={attendanceStats.checkinDates.slice(0, 7)}
      score={score}
      hasActiveWorkout={hasActiveWorkout}
      activeWorkoutDayLabel={activeWorkoutDayLabel}
      workoutTrackingEnabled={workoutTrackingEnabled}
    />
  )
}

import { redirect } from 'next/navigation'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import MemberDashboardClient from './MemberDashboardClient'
import { getAttendanceStats } from '@/lib/services/attendance'
import { getOrComputeScore } from '@/lib/services/score'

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

  const [inbodyRes, plansRes, historyRes, attendanceStats, score] = await Promise.all([
    supabase.from('inbody_reports').select('*').eq('member_id', profileId).order('created_at', { ascending: false }).limit(1).single(),
    supabase.from('plans').select('*').eq('member_id', profileId).eq('is_current', true).maybeSingle(),
    supabase.from('inbody_reports').select('*').eq('member_id', profileId).order('created_at', { ascending: true }),
    getAttendanceStats(serviceClient, profileId).catch(() => ({ totalCheckins: 0, checkinDates: [] as string[] })),
    getOrComputeScore(serviceClient, profileId).catch(() => null),
  ])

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
    />
  )
}

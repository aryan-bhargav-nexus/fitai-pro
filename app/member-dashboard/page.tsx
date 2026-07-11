import { redirect } from 'next/navigation'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import MemberDashboardClient from './MemberDashboardClient'
import { getAttendanceStats } from '@/lib/services/attendance'
import { getOrComputeScore } from '@/lib/services/score'
import { getMemberBadges } from '@/lib/services/gamification'

export default async function MemberDashboardPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  // DB foreign keys reference profiles.id, so resolve it from the auth user id first
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('user_id', user.id)
    .single()

  const serviceClient = createServiceClient()
  const profileId = profile?.id

  const [inbodyRes, plansRes, historyRes, attendanceStats, score, badges, streakRes] = await Promise.all([
    supabase.from('inbody_reports').select('*').eq('member_id', profileId).order('created_at', { ascending: false }).limit(1).single(),
    supabase.from('plans').select('*').eq('member_id', profileId).order('generated_at', { ascending: false }).limit(1).single(),
    supabase.from('inbody_reports').select('*').eq('member_id', profileId).order('created_at', { ascending: true }),
    getAttendanceStats(serviceClient, profileId).catch(() => ({ totalCheckins: 0, checkinDates: [] as string[] })),
    getOrComputeScore(serviceClient, profileId).catch(() => null),
    getMemberBadges(serviceClient, profileId).catch(() => []),
    serviceClient.from('streaks').select('current_streak, longest_streak').eq('member_id', profileId).single(),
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
      badges={badges}
      currentStreak={(streakRes.data as { current_streak?: number } | null)?.current_streak ?? 0}
      longestStreak={(streakRes.data as { longest_streak?: number } | null)?.longest_streak ?? 0}
    />
  )
}

import { createClient, createServiceClient } from '@/lib/supabase/server'
import { requireGymMemberProfile } from '@/lib/services/gymMemberAuth'
import { getAttendanceStats } from '@/lib/services/attendance'
import ProgressTab from '@/components/member/ProgressTab'
import AssessmentTab from '@/components/member/AssessmentTab'
import AttendanceHeatmap from '@/components/member/AttendanceHeatmap'
import WeeklyRecapCard from '@/components/member/WeeklyRecapCard'
import Card from '@/components/ui/Card'

// Phase 4B Part 15/16 — Progress, consolidating what used to be split across
// the old dashboard's Home tab (attendance heatmap), Progress tab (BCA
// trends) and Assessment tab (trainer write-up) into the one place a member
// goes to answer "am I improving?" — never a 5th/6th primary nav item for
// content this secondary (Part 2).
export default async function GymProgressPage() {
  const supabase = createClient()
  const { profile } = await requireGymMemberProfile(supabase)
  const serviceClient = createServiceClient()

  const [historyRes, plansRes, attendanceStats] = await Promise.all([
    supabase.from('inbody_reports').select('*').eq('member_id', profile.id).order('created_at', { ascending: true }),
    supabase.from('plans').select('trainer_assessment').eq('member_id', profile.id).eq('is_current', true).maybeSingle(),
    getAttendanceStats(serviceClient, profile.id).catch(() => ({ totalCheckins: 0, checkinDates: [] as string[] })),
  ])

  const history = historyRes.data || []
  const assessment = plansRes.data?.trainer_assessment as string | undefined

  return (
    <div className="space-y-6">
      <WeeklyRecapCard context="gym" recentDates={attendanceStats.checkinDates} />
      <AttendanceHeatmap attendanceCount={attendanceStats.totalCheckins} recentDates={attendanceStats.checkinDates} />
      <ProgressTab history={history} context="gym" memberId={profile.id} />
      {assessment ? (
        <AssessmentTab assessment={assessment} history={history} />
      ) : (
        <Card context="gym" padding="lg" className="text-center">
          <p className="text-white/30 text-sm">Your trainer&rsquo;s written assessment will appear here once available.</p>
        </Card>
      )}
    </div>
  )
}

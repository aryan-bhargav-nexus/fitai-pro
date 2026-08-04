import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { assertCanAccessMember, type CallerProfile } from '@/lib/services/permissions'
import { getAttendanceStats } from '@/lib/services/attendance'
import MemberWorkspaceClient from './MemberWorkspaceClient'

// Vytal OS Milestone 5 (§9) — the Member Workspace, promoted from
// GymDashboardClient's slide-over drawer to a real routed page: one member,
// one URL, deep-linkable, back-button-safe, reachable by a screen-reader or
// keyboard user the way a client-side-only drawer never was (§9
// Accessibility). Auth/role gating mirrors app/gym-dashboard/page.tsx
// exactly; the one addition is assertCanAccessMember, a single-resource
// guard this route family didn't have a caller for yet (a trainer must not
// be able to load another trainer's assigned member by guessing the URL).
export default async function MemberWorkspacePage({ params }: { params: { id: string } }) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role, gym_id, name, audience, gyms(name, type)')
    .eq('user_id', user.id)
    .eq('is_primary', true)
    .single()

  if (!profile || !['gym_owner', 'trainer'].includes(profile.role)) redirect('/login')

  const caller = profile as unknown as CallerProfile
  const canAccess = await assertCanAccessMember(supabase, caller, params.id)
  if (!canAccess) notFound()

  const { data: member } = await supabase
    .from('profiles')
    .select('id, name, email, primary_goal, training_experience, created_at, assigned_trainer_id')
    .eq('id', params.id)
    .eq('role', 'member')
    .maybeSingle()

  if (!member) notFound()

  const { data: inbodyReports } = await supabase
    .from('inbody_reports')
    .select('id, member_id, image_url, created_at, inbody_score, body_fat_percentage, smm_kg, weight_kg, bmi, bmr_kcal, visceral_fat')
    .eq('member_id', params.id)
    .order('created_at', { ascending: true })

  const { data: currentPlan } = await supabase
    .from('plans')
    .select('id, trainer_assessment, workout_plan, nutrition_plan')
    .eq('member_id', params.id)
    .eq('is_current', true)
    .maybeSingle()

  const attendance = await getAttendanceStats(supabase, params.id, 90)

  // Owner-only: the roster of trainers this member could be reassigned to
  // (§8 bulk/individual trainer-reassignment, wiring the existing
  // /api/assign-trainer endpoint to its first real UI call site).
  let trainers: { id: string; name: string }[] = []
  if (profile.role === 'gym_owner') {
    const { data } = await supabase
      .from('profiles')
      .select('id, name')
      .eq('gym_id', profile.gym_id)
      .eq('role', 'trainer')
      .order('name', { ascending: true })
    trainers = data || []
  }

  return (
    <MemberWorkspaceClient
      ownerProfile={{ role: profile.role, gym_id: profile.gym_id, name: profile.name }}
      gymName={(profile.gyms as any)?.name || 'Your Gym'}
      audience={(profile.gyms as any)?.type || profile.audience || 'gym'}
      member={member}
      inbodyReports={inbodyReports || []}
      currentPlan={currentPlan}
      attendance={attendance}
      trainers={trainers}
    />
  )
}

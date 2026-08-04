import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { trainerVisibilityOrFilter } from '@/lib/services/permissions'
import OverviewClient from '@/components/gym/OverviewClient'

// Vytal V2 Milestone 3A — Overview (formerly the "Dashboard" tab). Members/
// Attention/Plan Review are now real routes (app/gym-dashboard/{members,
// attention,plan-review}/page.tsx) instead of client-state tabs living on
// this same page — the sidebar was duplicating that navigation. Only the
// lightweight fields needed for KPI stats are fetched here; the full
// roster query lives on the Members route.
export default async function GymDashboardOverviewPage() {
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

  let membersQuery = supabase
    .from('profiles')
    .select('id, created_at, inbody_reports(inbody_score), plans(id)')
    .eq('gym_id', profile.gym_id)
    .eq('role', 'member')

  if (profile.role === 'trainer') {
    membersQuery = membersQuery.or(trainerVisibilityOrFilter(profile.id as string))
  }

  const { data: members } = await membersQuery
    .order('created_at', { referencedTable: 'inbody_reports', ascending: false })
    .limit(1, { referencedTable: 'inbody_reports' })
    .limit(1, { referencedTable: 'plans' })
    .limit(1000)

  return (
    <OverviewClient
      ownerProfile={profile}
      gymName={(profile.gyms as any)?.name || 'Your Gym'}
      audience={(profile.gyms as any)?.type || profile.audience || 'gym'}
      members={members || []}
    />
  )
}

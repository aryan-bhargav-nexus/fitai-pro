import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { trainerVisibilityOrFilter } from '@/lib/services/permissions'
import MembersPageClient from '@/components/gym/MembersPageClient'

const MAX_GYM_MEMBER_LIST_ROWS = 1000

// Vytal V2 Milestone 3A — Members promoted to its own route (was the
// `dashTab === 'members'` branch of the old GymDashboardClient monolith).
// Query unchanged from the prior /gym-dashboard page.
export default async function GymMembersPage() {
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
    .select(`
      id,
      name,
      email,
      primary_goal,
      training_experience,
      created_at,
      inbody_reports(inbody_score, body_fat_percentage),
      plans(id)
    `)
    .eq('gym_id', profile.gym_id)
    .eq('role', 'member')

  if (profile.role === 'trainer') {
    membersQuery = membersQuery.or(trainerVisibilityOrFilter(profile.id as string))
  }

  const { data: members } = await membersQuery
    .order('created_at', { ascending: false })
    .order('created_at', { referencedTable: 'inbody_reports', ascending: false })
    .limit(1, { referencedTable: 'inbody_reports' })
    .limit(1, { referencedTable: 'plans' })
    .limit(MAX_GYM_MEMBER_LIST_ROWS)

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
    <MembersPageClient
      ownerProfile={profile}
      gymName={(profile.gyms as any)?.name || 'Your Gym'}
      audience={(profile.gyms as any)?.type || profile.audience || 'gym'}
      initialMembers={members || []}
      trainers={trainers}
    />
  )
}

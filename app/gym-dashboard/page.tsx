import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import GymDashboardClient from './GymDashboardClient'

export default async function GymDashboardPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Only role + gym_id (of the owner row), audience (fallback below), and
  // gyms.name/type are ever read below or by GymDashboardClient — narrowed
  // from `*, gyms(*)`.
  const { data: profile } = await supabase
    .from('profiles')
    .select('role, gym_id, audience, gyms(name, type)')
    .eq('user_id', user.id)
    .eq('is_primary', true)
    .single()

  if (!profile || !['gym_owner', 'trainer'].includes(profile.role)) redirect('/login')

  // Narrowed to exactly what GymDashboardClient renders (see MemberRow) —
  // was `profiles(*)` (56 columns) per member, plus full inbody_reports/
  // plans history with no ordering. inbody_reports is now ordered+limited
  // to 1 per member (proven per-parent, not global, against this Supabase
  // project — see conversation notes) so `[0]` is guaranteed to be each
  // member's actual latest report, not an arbitrary one. plans is limited
  // to 1 per member since only existence (`.length > 0`) is ever checked.
  const { data: members } = await supabase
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
    .order('created_at', { ascending: false })
    .order('created_at', { referencedTable: 'inbody_reports', ascending: false })
    .limit(1, { referencedTable: 'inbody_reports' })
    .limit(1, { referencedTable: 'plans' })

  return (
    <GymDashboardClient
      ownerProfile={profile}
      gymName={(profile.gyms as any)?.name || 'Your Gym'}
      audience={(profile.gyms as any)?.type || profile.audience || 'gym'}
      initialMembers={members || []}
    />
  )
}

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import GymDashboardClient from './GymDashboardClient'

export default async function GymDashboardPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('*, gyms(*)')
    .eq('user_id', user.id)
    .eq('is_primary', true)
    .single()

  if (!profile || !['gym_owner', 'trainer'].includes(profile.role)) redirect('/login')

  const { data: members } = await supabase
    .from('profiles')
    .select(`
      *,
      inbody_reports(inbody_score, body_fat_percentage, smm_kg, created_at),
      plans(generated_at)
    `)
    .eq('gym_id', profile.gym_id)
    .eq('role', 'member')
    .order('created_at', { ascending: false })

  return (
    <GymDashboardClient
      ownerProfile={profile}
      gymName={(profile.gyms as any)?.name || 'Your Gym'}
      audience={(profile.gyms as any)?.type || profile.audience || 'gym'}
      initialMembers={members || []}
    />
  )
}

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import MemberSettingsClient from './MemberSettingsClient'
import TrainerSettingsClient from './TrainerSettingsClient'
import GymOwnerSettingsClient from './GymOwnerSettingsClient'

// Vytal V2 Milestone 3A — this route used to render one generic member-
// shaped settings form (goals/diet/equipment/injuries) to every role,
// including gym owners and trainers who have no use for it. It now
// branches by `role` into a distinct settings experience per role — the
// URL and nav entry point stay the same (every shell still links here),
// only what renders changes. super_admin gets its own page at
// /admin/settings instead (platform settings must never look like a gym
// member's settings).
export default async function ProfilePage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('*, gyms(name, type)')
    .eq('user_id', user.id)
    .eq('is_primary', true)
    .single()

  if (!profile) redirect('/login')

  if (profile.role === 'super_admin') redirect('/admin/settings')

  if (profile.role === 'gym_owner') {
    const { data: trainers } = await supabase
      .from('profiles')
      .select('id, name, email, created_at')
      .eq('gym_id', profile.gym_id)
      .eq('role', 'trainer')
      .order('name', { ascending: true })

    const { count: memberCount } = await supabase
      .from('profiles')
      .select('*', { count: 'exact', head: true })
      .eq('gym_id', profile.gym_id)
      .eq('role', 'member')

    return (
      <GymOwnerSettingsClient
        profile={profile}
        gymName={(profile.gyms as any)?.name || 'Your Gym'}
        gymType={(profile.gyms as any)?.type || 'gym'}
        trainers={trainers || []}
        memberCount={memberCount || 0}
      />
    )
  }

  if (profile.role === 'trainer') {
    const { data: assignedMembers } = await supabase
      .from('profiles')
      .select('id, name, email, primary_goal, assigned_trainer_id')
      .eq('gym_id', profile.gym_id)
      .eq('role', 'member')
      .or(`assigned_trainer_id.is.null,assigned_trainer_id.eq.${profile.id}`)
      .order('name', { ascending: true })

    return (
      <TrainerSettingsClient
        profile={profile}
        gymName={(profile.gyms as any)?.name || 'Your Gym'}
        assignedMembers={(assignedMembers || []).map(m => ({ ...m, isGeneral: m.assigned_trainer_id == null }))}
      />
    )
  }

  const { count: planCount } = await supabase
    .from('plans')
    .select('*', { count: 'exact', head: true })
    .eq('member_id', profile.id)

  const { data: latestReport } = await supabase
    .from('inbody_reports')
    .select('weight_kg, created_at')
    .eq('member_id', profile.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  return <MemberSettingsClient profile={profile} userId={user.id} hasPlan={(planCount || 0) > 0} latestWeight={latestReport || null} />
}

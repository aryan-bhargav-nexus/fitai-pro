import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import AttentionPageClient from '@/components/gym/AttentionPageClient'

// Vytal V2 Milestone 3A — Attention promoted to its own route (was the
// `dashTab === 'intelligence'` branch of the old GymDashboardClient
// monolith). IntelligenceFeed fetches its own data client-side, same as
// before — this route only needs the caller's identity for the shell.
export default async function GymAttentionPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role, name, audience, gyms(name, type)')
    .eq('user_id', user.id)
    .eq('is_primary', true)
    .single()

  if (!profile || !['gym_owner', 'trainer'].includes(profile.role)) redirect('/login')

  return (
    <AttentionPageClient
      ownerProfile={profile}
      gymName={(profile.gyms as any)?.name || 'Your Gym'}
      audience={(profile.gyms as any)?.type || profile.audience || 'gym'}
    />
  )
}

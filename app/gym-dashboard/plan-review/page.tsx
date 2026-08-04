import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import PlanReviewPageClient from '@/components/gym/PlanReviewPageClient'

// Vytal V2 Milestone 3A — Plan Review promoted to its own route (was the
// `dashTab === 'ai_queue'` branch of the old GymDashboardClient monolith).
export default async function GymPlanReviewPage() {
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
    <PlanReviewPageClient
      ownerProfile={profile}
      gymName={(profile.gyms as any)?.name || 'Your Gym'}
      audience={(profile.gyms as any)?.type || profile.audience || 'gym'}
    />
  )
}

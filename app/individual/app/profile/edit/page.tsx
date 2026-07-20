import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import ProfileEditForm from '@/components/individual-app/ProfileEditForm'

export default async function IndividualProfileEditPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/individual/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, primary_goal, target_goal, goal_timeframe, training_experience, days_available, dietary_preference, diet_budget, supplements_ok, injury_history, height_cm, weight_kg, body_type, age')
    .eq('user_id', user.id)
    .eq('audience', 'individual')
    .single()

  if (!profile) redirect('/individual/login')

  const { count: bcaCount } = await supabase
    .from('inbody_reports')
    .select('id', { count: 'exact', head: true })
    .eq('member_id', profile.id)

  return (
    <div className="max-w-xl">
      <h1 className="font-syne font-black text-2xl md:text-3xl text-white mb-1">Edit profile</h1>
      <p className="text-white/40 text-sm mb-8">
        Update your facts and preferences. This won&rsquo;t change your current plan automatically — refresh it anytime from Home.
      </p>
      <ProfileEditForm initial={profile} hasBca={(bcaCount || 0) > 0} />
    </div>
  )
}

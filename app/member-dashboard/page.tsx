import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import MemberDashboardClient from './MemberDashboardClient'

export default async function MemberDashboardPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  // DB foreign keys reference profiles.id, so resolve it from the auth user id first
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('user_id', user.id)
    .single()

  const [inbodyRes, plansRes, historyRes] = await Promise.all([
    supabase.from('inbody_reports').select('*').eq('member_id', profile?.id).order('created_at', { ascending: false }).limit(1).single(),
    supabase.from('plans').select('*').eq('member_id', profile?.id).order('generated_at', { ascending: false }).limit(1).single(),
    supabase.from('inbody_reports').select('*').eq('member_id', profile?.id).order('created_at', { ascending: true }),
  ])

  return (
    <MemberDashboardClient
      profile={profile}
      inbody={inbodyRes.data}
      plans={plansRes.data}
      history={historyRes.data || []}
      userId={user.id}
      isFree={(profile as any)?.plan_tier === 'free'}
    />
  )
}

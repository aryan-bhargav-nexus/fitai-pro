import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import AdminSettingsClient from './AdminSettingsClient'

// Vytal V2 Milestone 3A — the super_admin settings destination
// (app/profile/page.tsx redirects super_admin here). Platform settings
// only — never gym-level settings, which live at /profile for gym_owner.
export default async function AdminSettingsPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, name, email, role')
    .eq('user_id', user.id)
    .eq('is_primary', true)
    .single()

  if (!profile || profile.role !== 'super_admin') redirect('/login')

  const { count: gymCount } = await supabase.from('gyms').select('*', { count: 'exact', head: true })
  const { count: profileCount } = await supabase.from('profiles').select('*', { count: 'exact', head: true })

  return <AdminSettingsClient profile={profile} gymCount={gymCount || 0} profileCount={profileCount || 0} />
}

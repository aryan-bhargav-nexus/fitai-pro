import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import AdminClient from './AdminClient'

export default async function AdminPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('user_id', user.id)
    .single()

  if (!profile || profile.role !== 'super_admin') redirect('/login')

  const [gymsRes, allMembersRes, promptsRes] = await Promise.all([
    supabase.from('gyms').select('*, profiles!gyms_owner_id_fkey(name, email)').order('created_at', { ascending: false }),
    supabase.from('profiles').select('*, gyms(name)').neq('role', 'super_admin').order('created_at', { ascending: false }),
    supabase.from('ai_prompts').select('*').order('created_at', { ascending: true }),
  ])

  return (
    <AdminClient
      gyms={gymsRes.data || []}
      members={allMembersRes.data || []}
      prompts={promptsRes.data || []}
    />
  )
}

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import DemoGeneratorClient from './DemoGeneratorClient'

// Developer/Admin only — Demo Gym Generator. Same gate as app/admin/page.tsx
// (session + profiles.role === 'super_admin'), and deliberately unlinked
// from any customer-facing navigation, matching /admin's own precedent of
// being reachable only by a developer who already knows the URL. Every API
// route this page calls re-checks super_admin independently server-side
// (lib/admin/requireSuperAdmin.ts) — this page-level gate is not the only
// thing standing between a non-admin and the underlying data.
export default async function DemoGeneratorPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('user_id', user.id)
    .eq('is_primary', true)
    .single()

  if (!profile || profile.role !== 'super_admin') redirect('/login')

  return <DemoGeneratorClient />
}

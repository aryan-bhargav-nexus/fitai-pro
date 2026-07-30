import { createClient, createServiceClient } from '@/lib/supabase/server'

// Shared server-side gate for every developer/admin-only surface. Same
// pattern app/admin/page.tsx and app/api/admin/waitlist-launch/route.ts
// already use inline (cookie-bound client to identify the caller, then a
// service-role read of profiles.role to bypass RLS) — factored out here so
// every new Demo Generator route re-derives it independently rather than
// trusting a shared in-memory flag or the page having already checked once.
// Defense in depth: even if the page route is somehow reached, every API
// route this page calls performs this exact same check again itself.
export interface SuperAdminCaller {
  userId: string
  profileId: string
}

export async function requireSuperAdmin(): Promise<SuperAdminCaller | null> {
  const userSupabase = createClient()
  const { data: { user } } = await userSupabase.auth.getUser()
  if (!user) return null

  const supabase = createServiceClient()
  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role')
    .eq('user_id', user.id)
    .eq('is_primary', true)
    .maybeSingle()

  if (!profile || profile.role !== 'super_admin') return null
  return { userId: user.id, profileId: profile.id }
}

import { cache } from 'react'
import { redirect } from 'next/navigation'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Profile } from '@/types'

// Phase 4B — the Gym member routing guard, extracted verbatim from the
// original single-page app/member-dashboard/page.tsx (Phase 1's
// product-separation guard, unchanged) so every route in the new
// Home/Training/Nutrition/Progress split enforces the exact same
// redirect rules instead of four hand-copied guards that could drift out
// of sync. No auth/RLS semantics changed — this only moves where the
// checks live.
//
// Session 2 (performance pass) — wrapped in React's cache() because the
// shell layout AND its page (e.g. (shell)/layout.tsx + (shell)/page.tsx)
// both call this on every navigation: without memoization that's
// auth.getUser() + a `profiles` select + a conditional `gyms` lookup, each
// run TWICE per request. cache() scopes memoization to a single render
// pass, so this is safe — no cross-request staleness, same `supabase`
// client instance already passed through consistently at every call site.
export const requireGymMemberProfile = cache(async (supabase: SupabaseClient): Promise<{ user: { id: string }; profile: Profile; gymName: string | null }> => {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('user_id', user.id)
    .eq('is_primary', true)
    .single()

  if (!profile) redirect('/login')
  if (profile.role === 'super_admin') redirect('/admin')
  if (profile.role === 'gym_owner' || profile.role === 'trainer') redirect('/gym-dashboard')
  if (profile.role !== 'member') redirect('/login')
  if (profile.audience === 'individual') redirect('/individual/app')

  let gymName: string | null = null
  if (profile.gym_id) {
    const { data: gym } = await supabase.from('gyms').select('name').eq('id', profile.gym_id).maybeSingle()
    gymName = gym?.name ?? null
  }

  return { user, profile: profile as Profile, gymName }
})

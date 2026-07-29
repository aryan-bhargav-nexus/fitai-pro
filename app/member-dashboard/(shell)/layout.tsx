import { createClient } from '@/lib/supabase/server'
import { requireGymMemberProfile } from '@/lib/services/gymMemberAuth'
import GymMemberShell from '@/components/member/GymMemberShell'

// Phase 4B Part 5 — the persistent Gym member shell (nav + header),
// wrapping Home/Training/Nutrition/Progress via a route group so it stays
// mounted across navigations and each route's own loading.tsx only
// replaces the content area, never the whole screen (Part 28/35: no nav
// flash between routes). The focused, full-screen Active Workout Logger and
// History routes deliberately live OUTSIDE this group (app/member-dashboard/
// workout, app/member-dashboard/history) — same URLs as before, untouched.
export default async function GymMemberShellLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient()
  const { user, profile, gymName } = await requireGymMemberProfile(supabase)

  const { data: plan } = await supabase
    .from('plans')
    .select('id')
    .eq('member_id', profile.id)
    .eq('is_current', true)
    .maybeSingle()

  return (
    <GymMemberShell name={profile.name || ''} userId={user.id} gymName={gymName} hasPlans={!!plan}>
      {children}
    </GymMemberShell>
  )
}

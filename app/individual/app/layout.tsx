import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { resolveHomeForProfile } from '@/lib/product-context'
import IndividualShell from '@/components/individual-app/IndividualShell'

// The Vytal Individual application shell — Phase 1 Part 5/6. Server-side
// auth + product-context guard runs on every request under /individual/app,
// as defense in depth alongside middleware.ts: an authenticated Gym owner,
// trainer, or gym-managed member who reaches this URL (old bookmark, typed
// link, shared link) is redirected to their real product context rather than
// ever being shown Individual UI or Individual data.
export default async function IndividualAppLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/individual/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, name, email, role, audience, onboarding_complete, primary_goal')
    .eq('user_id', user.id)
    .single()

  if (!profile) redirect('/individual/login')

  if (profile.audience !== 'individual') {
    redirect(resolveHomeForProfile(profile))
  }
  if (!profile.onboarding_complete) {
    redirect('/onboard')
  }

  return (
    <IndividualShell name={profile.name} email={profile.email}>
      {children}
    </IndividualShell>
  )
}

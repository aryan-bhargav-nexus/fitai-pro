import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { getScanEntitlement } from '@/lib/services/scanEntitlement'
import BcaUploadForm from '@/components/individual-app/BcaUploadForm'
import { resolveBrandTokens } from '@/lib/design/theme'

const tokens = resolveBrandTokens('individual')

// Standalone BCA upload destination for both Home reminders (Phase 2 Part
// 7/8). Entitlement is checked server-side before the upload form ever
// renders — an honest "you're out of scans" state, never a form that
// silently fails or misrepresents what's available (Phase 2 Part 8).
export default async function IndividualBcaPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role, plan_tier, subscription_status, trial_started_at, trial_ends_at, current_period_start, complimentary_expires_at')
    .eq('user_id', user!.id)
    .eq('audience', 'individual')
    .single()

  const entitlement = profile ? await getScanEntitlement(supabase, profile) : null
  const outOfScans = entitlement?.remaining === 0

  return (
    <div className="max-w-xl" data-tour="bca-overview">
      <h1 className="font-syne font-black text-2xl md:text-3xl mb-1" style={{ color: tokens.textPrimary }}>Body Composition Analysis</h1>
      <p className="text-sm mb-8" style={{ color: tokens.textMuted }}>
        A fresh BCA gives Vytal deeper insight into your body composition, and refreshes your plan with what it learns.
      </p>

      {outOfScans ? (
        <div className="rounded-2xl p-8 text-center" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
          <h2 className="font-syne font-bold text-lg mb-3" style={{ color: tokens.textPrimary }}>You&rsquo;ve used your available analyses</h2>
          <p className="text-sm leading-relaxed mb-6" style={{ color: tokens.textSecondary }}>
            {entitlement?.isFree
              ? "Your free preview included one BCA analysis, and it's been used. Subscribe to unlock ongoing BCA analysis and plan refreshes."
              : "You've used all the plan refreshes included in your current plan this period. They renew next cycle, or you can upgrade for more."}
          </p>
          <Link href="/upgrade" className="inline-block px-6 py-3 rounded-xl font-bold text-black text-sm" style={{ background: tokens.accentGradient }}>
            View plans
          </Link>
        </div>
      ) : (
        <BcaUploadForm />
      )}
    </div>
  )
}

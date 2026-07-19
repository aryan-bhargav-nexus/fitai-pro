import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { INDIVIDUAL_COLORS } from '@/components/individual/palette'
import EmptyState from '@/components/individual-app/EmptyState'

// Home — "What matters today?" (Phase 0.3, Section 4). Phase 1 keeps this
// intentionally light: a real, personal snapshot from data that already
// exists (Profile, current plan), with no fabricated Home Intelligence
// prioritization — that module doesn't exist yet (Phase 2+).
export default async function IndividualHomePage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, name, primary_goal, target_goal')
    .eq('user_id', user!.id)
    .single()

  const { data: plan } = profile
    ? await supabase.from('plans').select('id, generated_at').eq('member_id', profile.id).eq('is_current', true).maybeSingle()
    : { data: null }

  const firstName = (profile?.name || '').split(' ')[0] || 'there'

  return (
    <div className="max-w-3xl">
      <h1 className="font-syne font-black text-2xl md:text-3xl text-white mb-1">Welcome back, {firstName}.</h1>
      <p className="text-white/40 text-sm mb-8">Here&rsquo;s what&rsquo;s here for you today.</p>

      {plan ? (
        <div className="grid sm:grid-cols-2 gap-4">
          <Link
            href="/individual/app/training"
            className="rounded-2xl p-6 block transition-colors"
            style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}
          >
            <div className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: INDIVIDUAL_COLORS.blue }}>Training</div>
            <p className="text-white/70 text-sm leading-relaxed">Your current plan is ready — see what to train, and why.</p>
          </Link>
          <Link
            href="/individual/app/nutrition"
            className="rounded-2xl p-6 block transition-colors"
            style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}
          >
            <div className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: INDIVIDUAL_COLORS.emerald }}>Nutrition</div>
            <p className="text-white/70 text-sm leading-relaxed">See what to eat today, and why.</p>
          </Link>
        </div>
      ) : (
        <EmptyState
          title="Your plan is being put together"
          description="We couldn't find a current plan yet. If you just finished onboarding, this can take a moment — refresh shortly, or head back to onboarding if it hasn't started."
          action={{ label: 'Go to onboarding', href: '/onboard' }}
        />
      )}

      {(profile?.target_goal || profile?.primary_goal) && (
        <p className="mt-8 text-xs text-white/30">
          Working toward: <span className="text-white/60">{profile.target_goal || profile.primary_goal}</span>
        </p>
      )}
    </div>
  )
}

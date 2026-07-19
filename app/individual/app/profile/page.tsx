import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { INDIVIDUAL_COLORS } from '@/components/individual/palette'

const SECONDARY_NAV = [
  { label: 'Settings', description: 'Notifications, units, automation preferences' },
  { label: 'Subscription', description: 'Current plan, upgrade, billing history' },
  { label: 'Privacy', description: 'Consent, data export, account deletion' },
  { label: 'Integrations', description: 'Connected devices & apps' },
  { label: 'Support', description: 'Help center, contact support' },
]

// Profile — "Who am I, and what am I working toward?" (Phase 0.3, Section
// 4), and the gateway to Settings/Subscription/Privacy/Integrations/Support
// (Phase 0.3, Section 2 — one layer behind Profile, never in primary nav).
// Phase 1 shows real Identity/Profile/Goals facts already collected during
// onboarding; the five secondary destinations are listed but not yet built
// out as full screens — that's Phase 2+ scope, called out in the Phase 1
// report rather than stubbed silently.
export default async function IndividualProfilePage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: profile } = await supabase
    .from('profiles')
    .select('name, email, age, gender, primary_goal, target_goal, training_experience, dietary_preference, plan_tier')
    .eq('user_id', user!.id)
    .single()

  const rows: [string, string | number | null | undefined][] = [
    ['Name', profile?.name],
    ['Email', profile?.email],
    ['Age', profile?.age],
    ['Goal', profile?.target_goal || profile?.primary_goal],
    ['Training experience', profile?.training_experience],
    ['Dietary preference', profile?.dietary_preference],
    ['Plan', profile?.plan_tier ? profile.plan_tier.replace(/_/g, ' ') : undefined],
  ]

  return (
    <div className="max-w-2xl">
      <h1 className="font-syne font-black text-2xl md:text-3xl text-white mb-1">Profile</h1>
      <p className="text-white/40 text-sm mb-8">Who you are, and what you&rsquo;re working toward.</p>

      <div className="rounded-2xl overflow-hidden mb-8" style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}>
        {rows.filter(([, v]) => v).map(([label, value]) => (
          <div key={label} className="flex items-center justify-between px-5 py-3.5" style={{ borderBottom: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}>
            <span className="text-white/40 text-xs uppercase tracking-wider">{label}</span>
            <span className="text-white/85 text-sm">{value}</span>
          </div>
        ))}
      </div>

      <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: INDIVIDUAL_COLORS.textFaint }}>More</div>
      <div className="rounded-2xl overflow-hidden mb-8" style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}>
        {SECONDARY_NAV.map(item => (
          <div key={item.label} className="flex items-center justify-between px-5 py-4" style={{ borderBottom: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}>
            <div>
              <div className="text-white/80 text-sm font-medium">{item.label}</div>
              <div className="text-white/30 text-xs mt-0.5">{item.description}</div>
            </div>
            <span className="text-white/20 text-[10px] uppercase tracking-widest">Coming soon</span>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between">
        <Link href="/gyms" className="text-xs" style={{ color: INDIVIDUAL_COLORS.textFaint }}>
          For Gyms &amp; Trainers →
        </Link>
        <a
          href="/auth/signout?next=/individual/login"
          className="text-xs px-4 py-2 rounded-xl font-semibold"
          style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}`, color: 'rgba(255,255,255,0.6)' }}
        >
          Sign out
        </a>
      </div>
    </div>
  )
}

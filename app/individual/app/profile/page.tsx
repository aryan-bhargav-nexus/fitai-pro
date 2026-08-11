import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { resolveBrandTokens } from '@/lib/design/theme'
import SignOutLink from '@/components/analytics/SignOutLink'

const tokens = resolveBrandTokens('individual')

const SECONDARY_NAV = [
  { label: 'Settings', href: '/individual/app/settings', description: 'Account, notifications, automation preferences' },
  { label: 'Subscription', href: '/individual/app/subscription', description: 'Current plan, upgrade, billing history' },
  { label: 'Privacy', href: '/individual/app/privacy', description: 'Consent, data export, account deletion' },
  { label: 'Integrations', href: '/individual/app/integrations', description: 'Connected devices & apps' },
  { label: 'Support', href: '/individual/app/support', description: 'Help center, contact support' },
]

const BODY_TYPE_LABELS: Record<string, string> = {
  leaner: 'Leaner build',
  athletic: 'Athletic / muscular build',
  fuller: 'Fuller build',
  prefer_not_to_say: 'Prefer not to say',
}

// Profile — "Who am I, and what am I working toward?" (Phase 0.3, Section
// 4), and the gateway to Settings/Subscription/Privacy/Integrations/Support
// (Phase 0.3, Section 2). Phase 2: real editable facts, and every secondary
// destination is now a real page (some with real functionality, some with
// honest "Coming soon" sections inside — never faked, see Phase 2 report).
export default async function IndividualProfilePage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: profile } = await supabase
    .from('profiles')
    .select('name, email, age, gender, primary_goal, target_goal, training_experience, dietary_preference, plan_tier, height_cm, weight_kg, body_type')
    .eq('user_id', user!.id)
    .eq('audience', 'individual')
    .single()

  const rows: [string, string | number | null | undefined][] = [
    ['Name', profile?.name],
    ['Email', profile?.email],
    ['Age', profile?.age],
    ['Height', profile?.height_cm ? `${profile.height_cm} cm` : undefined],
    ['Weight', profile?.weight_kg ? `${profile.weight_kg} kg` : undefined],
    ['Build (self-described)', profile?.body_type ? BODY_TYPE_LABELS[profile.body_type] : undefined],
    ['Goal', profile?.target_goal || profile?.primary_goal],
    ['Training experience', profile?.training_experience],
    ['Dietary preference', profile?.dietary_preference],
    ['Plan', profile?.plan_tier ? profile.plan_tier.replace(/_/g, ' ') : undefined],
  ]

  return (
    <div className="max-w-2xl">
      <div className="flex items-center justify-between mb-1">
        <h1 className="font-syne font-black text-2xl md:text-3xl" style={{ color: tokens.textPrimary }}>Profile</h1>
        <Link
          href="/individual/app/profile/edit"
          className="text-xs px-4 py-2 rounded-xl font-semibold"
          style={{ background: tokens.surface, border: `1px solid ${tokens.border}`, color: tokens.textSecondary }}
        >
          Edit
        </Link>
      </div>
      <p className="text-sm mb-8" style={{ color: tokens.textMuted }}>Who you are, and what you&rsquo;re working toward.</p>

      <div className="rounded-2xl overflow-hidden mb-8" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
        {rows.filter(([, v]) => v).map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-3 px-5 py-3.5" style={{ borderBottom: `1px solid ${tokens.border}` }}>
            <span className="text-xs uppercase tracking-wider shrink-0" style={{ color: tokens.textMuted }}>{label}</span>
            <span className="text-sm min-w-0 truncate text-right" style={{ color: tokens.textSecondary }} title={String(value)}>{value}</span>
          </div>
        ))}
      </div>

      <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: tokens.textMuted }}>More</div>
      <div className="rounded-2xl overflow-hidden mb-8" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
        {SECONDARY_NAV.map((item, i, arr) => (
          <Link
            key={item.label}
            href={item.href}
            className="flex items-center justify-between px-5 py-4"
            style={{ borderBottom: i < arr.length - 1 ? `1px solid ${tokens.border}` : 'none' }}
          >
            <div>
              <div className="text-sm font-medium" style={{ color: tokens.textSecondary }}>{item.label}</div>
              <div className="text-xs mt-0.5" style={{ color: tokens.textMuted }}>{item.description}</div>
            </div>
            <span className="text-xs" style={{ color: tokens.textMuted }}>→</span>
          </Link>
        ))}
      </div>

      <div className="flex items-center justify-between">
        <Link href="/gyms" className="text-xs" style={{ color: tokens.textMuted }}>
          For Gyms &amp; Trainers →
        </Link>
        <SignOutLink
          href="/auth/signout?next=/individual/login"
          className="text-xs px-4 py-2 rounded-xl font-semibold"
          style={{ background: tokens.surface, border: `1px solid ${tokens.border}`, color: tokens.textSecondary }}
        >
          Sign out
        </SignOutLink>
      </div>
    </div>
  )
}

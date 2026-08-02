import { createClient, createServiceClient } from '@/lib/supabase/server'
import { listMemberDataRequests } from '@/lib/services/dataRequests'
import { resolveBrandTokens } from '@/lib/design/theme'
import PrivacyActions from '@/components/individual-app/PrivacyActions'

const tokens = resolveBrandTokens('individual')

// Privacy — "Who has access to my data, and can I control or remove it?"
// (Phase 0.3, Section 4). Real functionality (Phase 2 Part 11): export and
// deletion-request are wired to the existing, already-shared Privacy
// governance backend (Phase 7) — not stubbed.
export default async function IndividualPrivacyPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const service = createServiceClient()
  const { data: profile } = await service.from('profiles').select('id').eq('user_id', user!.id).eq('audience', 'individual').single()
  const requests = profile ? await listMemberDataRequests(service, profile.id) : []
  const hasPendingDeletion = requests.some(r => r.request_type === 'deletion' && r.status !== 'completed' && r.status !== 'rejected')

  return (
    <div className="max-w-xl">
      <h1 className="font-syne font-black text-2xl md:text-3xl mb-1" style={{ color: tokens.textPrimary }}>Privacy</h1>
      <p className="text-sm mb-8" style={{ color: tokens.textMuted }}>Who has access to your data, and how to control it.</p>

      <PrivacyActions hasPendingDeletion={hasPendingDeletion} />

      <div className="text-xs font-bold uppercase tracking-widest mb-3 mt-8" style={{ color: tokens.textMuted }}>More</div>
      <div className="rounded-2xl overflow-hidden" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
        {[
          { label: 'Consent management', desc: 'Per-category consent — BCA data, marketing, and more' },
          { label: 'Gym-sharing permissions', desc: 'No automatic sharing with any gym, ever, unless you explicitly grant it' },
        ].map((item, i, arr) => (
          <div key={item.label} className="flex items-center justify-between px-5 py-4" style={{ borderBottom: i < arr.length - 1 ? `1px solid ${tokens.border}` : 'none' }}>
            <div>
              <div className="text-sm font-medium" style={{ color: tokens.textSecondary }}>{item.label}</div>
              <div className="text-xs mt-0.5" style={{ color: tokens.textMuted }}>{item.desc}</div>
            </div>
            <span className="text-[10px] uppercase tracking-widest shrink-0 ml-4" style={{ color: tokens.textMuted }}>Coming soon</span>
          </div>
        ))}
      </div>
    </div>
  )
}

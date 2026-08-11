'use client'

import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { trackLogoutAndRedirect } from '@/lib/analytics/client'
import IntelligenceFeed from '@/components/gym/IntelligenceFeed'
import GymShell from '@/components/gym/GymShell'
import { getLabels } from '@/lib/audience-labels'
import { resolveBrandTokens } from '@/lib/design/theme'
import type { IntelligenceFeedItem } from '@/lib/intelligence/types'
import type { Profile } from '@/types'

interface Props {
  ownerProfile: Pick<Profile, 'role' | 'name'>
  gymName: string
  audience?: string
}

// Vytal V2 Milestone 3A — Attention promoted from a client-state tab to
// its own real route, matching the sidebar's own destination.
export default function AttentionPageClient({ ownerProfile, gymName, audience = 'gym' }: Props) {
  const router = useRouter()
  const supabase = createClient()
  const L = getLabels(audience)
  const isOwner = ownerProfile.role === 'gym_owner'
  const tokens = resolveBrandTokens('gym')

  const viewMember = (memberId: string) => router.push(`/gym-dashboard/members/${memberId}`)
  const signOut = async () => {
    try { await supabase.auth.signOut({ scope: 'global' }) } catch {}
    trackLogoutAndRedirect()
  }

  return (
    <GymShell gymName={gymName} roleLabel={isOwner ? L.ownerRole : 'Trainer'} userName={ownerProfile.name || gymName} onSignOut={signOut}>
      <div className="mb-6">
        <h1 className="font-syne font-black text-3xl mb-1" style={{ color: tokens.textPrimary }}>Attention</h1>
        <p style={{ color: tokens.textMuted }}>Who needs you today</p>
      </div>
      <IntelligenceFeed onOpenMember={(item: IntelligenceFeedItem) => viewMember(item.memberId)} />
    </GymShell>
  )
}

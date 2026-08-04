'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import StreakBadge from '@/components/ui/StreakBadge'
import BadgeGrid, { type EarnedBadge } from '@/components/ui/BadgeGrid'
import MilestoneCelebration from '@/components/ui/MilestoneCelebration'
import { resolveBrandTokens, type BrandContext } from '@/lib/design/theme'

interface StreakRow {
  current_streak: number
  longest_streak: number
}

interface MemberBadgeRow {
  badge_code: string
  earned_at: string
  badges: { name: string; description: string; icon_emoji: string } | { name: string; description: string; icon_emoji: string }[] | null
}

// Phase 2 continuation — the member/individual-facing gamification surface
// (the trainer/owner side already got MemberStreakBadge in Part 1). Same
// RLS-gated direct-read pattern as MemberCheckinHistory/MemberStreakBadge:
// the caller passes their own profile id (already fetched server-side by
// the page), this component just renders it. Shared by both the Gym member
// Progress page and the Individual Progress page via `context`.
export default function MyGamification({ memberId, context = 'individual' }: { memberId: string; context?: BrandContext }) {
  const supabase = createClient()
  const tokens = resolveBrandTokens(context)
  const [streak, setStreak] = useState<StreakRow | null>(null)
  const [badges, setBadges] = useState<EarnedBadge[]>([])
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoaded(false)
    Promise.all([
      supabase.from('streaks').select('current_streak, longest_streak').eq('member_id', memberId).maybeSingle(),
      supabase.from('member_badges').select('badge_code, earned_at, badges(name, description, icon_emoji)').eq('member_id', memberId).order('earned_at', { ascending: false }),
    ]).then(([streakRes, badgesRes]) => {
      if (cancelled) return
      setStreak((streakRes.data as StreakRow) || null)
      const rows = (badgesRes.data as MemberBadgeRow[] | null) || []
      setBadges(rows.map((r) => {
        const b = Array.isArray(r.badges) ? r.badges[0] : r.badges
        return { code: r.badge_code, earned_at: r.earned_at, name: b?.name ?? r.badge_code, description: b?.description ?? '', icon_emoji: b?.icon_emoji ?? '🏅' }
      }))
      setLoaded(true)
    })
    return () => { cancelled = true }
  }, [memberId]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!loaded) return null

  const current = streak?.current_streak ?? 0
  const justHitMilestone = current === 3 || current === 7 || current === 30

  return (
    <div className="rounded-2xl p-4 space-y-4" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide" style={{ color: tokens.textMuted }}>Your streak & badges</h3>
        <StreakBadge context={context} current={current} longest={streak?.longest_streak ?? 0} />
      </div>

      {justHitMilestone && (
        <MilestoneCelebration context={context} title="Milestone!">
          {current}-day streak — that&apos;s a real habit forming. Keep the momentum going.
        </MilestoneCelebration>
      )}

      <BadgeGrid context={context} badges={badges} />
    </div>
  )
}

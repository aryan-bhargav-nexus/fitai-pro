import { resolveBrandTokens, type BrandContext } from '@/lib/design/theme'

export interface EarnedBadge {
  code: string
  name: string
  description: string
  icon_emoji: string
  earned_at: string
}

interface BadgeGridProps {
  badges: EarnedBadge[]
  context?: BrandContext
}

// Phase 2 continuation — the first UI anywhere that renders `member_badges`.
// The catalog/award logic (lib/services/gamification.ts) has existed since
// Phase 3's backend pass with no consumer; this is that consumer. Earned-
// only by design: an unearned-badges "locked" grid would just be a longer
// list of things a member hasn't done, which cuts against "celebrate
// progress, never shame" — a fresh member with zero badges gets the calm
// empty-state message below, not a wall of greyed-out locks.
export default function BadgeGrid({ badges, context = 'individual' }: BadgeGridProps) {
  const tokens = resolveBrandTokens(context)

  if (badges.length === 0) {
    return (
      <p className="text-sm" style={{ color: tokens.textMuted }}>
        No badges yet — they&apos;ll show up here as you train, check in, and hit milestones.
      </p>
    )
  }

  return (
    <div className="flex flex-wrap gap-2">
      {badges.map((b) => (
        <div
          key={b.code}
          title={`${b.description} · earned ${new Date(b.earned_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}`}
          className="flex items-center gap-2 rounded-full pl-2 pr-3 py-1.5"
          style={{ background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}` }}
        >
          <span className="text-base leading-none">{b.icon_emoji}</span>
          <span className="text-xs font-semibold" style={{ color: tokens.textPrimary }}>{b.name}</span>
        </div>
      ))}
    </div>
  )
}

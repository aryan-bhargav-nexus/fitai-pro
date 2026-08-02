import { resolveBrandTokens, type BrandContext } from '@/lib/design/theme'

interface WeeklyRecapCardProps {
  recentDates: string[]
  context?: BrandContext
}

function countInLastNDays(dates: string[], n: number, offsetDays = 0) {
  const now = Date.now()
  const start = now - (n + offsetDays) * 86_400_000
  const end = now - offsetDays * 86_400_000
  return dates.filter((d) => {
    const t = new Date(d).getTime()
    return t > start && t <= end
  }).length
}

// Phase 2 continuation — Weekly Recap (Objective 8). Derived entirely from
// attendance dates the Progress page already fetches (no new query, no new
// backend). Comparative framing ("vs last week"), never a bare count —
// same "celebrate progress, never shame" rule as BadgeGrid: a quieter week
// reads as neutral information, not a red/declining metric.
export default function WeeklyRecapCard({ recentDates, context = 'gym' }: WeeklyRecapCardProps) {
  const tokens = resolveBrandTokens(context)
  const thisWeek = countInLastNDays(recentDates, 7)
  const lastWeek = countInLastNDays(recentDates, 7, 7)
  const delta = thisWeek - lastWeek

  return (
    <div className="rounded-2xl p-4" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
      <div className="flex items-center justify-between mb-1">
        <h3 className="text-xs font-semibold uppercase tracking-wide" style={{ color: tokens.textMuted }}>This week</h3>
        {lastWeek > 0 && (
          <span className="text-xs font-mono" style={{ color: delta > 0 ? tokens.success : delta < 0 ? tokens.textMuted : tokens.textMuted }}>
            {delta > 0 ? `+${delta} vs last week` : delta < 0 ? `${delta} vs last week` : 'same as last week'}
          </span>
        )}
      </div>
      <div className="font-mono font-black text-2xl" style={{ color: tokens.textPrimary }}>
        {thisWeek} check-in{thisWeek === 1 ? '' : 's'}
      </div>
    </div>
  )
}

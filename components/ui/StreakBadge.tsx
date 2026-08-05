import { resolveBrandTokens, type BrandContext } from '@/lib/design/theme'
import { Flame, Sprout } from 'lucide-react'

interface StreakBadgeProps {
  current: number
  longest?: number
  context?: BrandContext
  size?: 'sm' | 'md'
}

// Phase 2 — the one shared streak chip. Purely presentational: callers own
// fetching `current`/`longest` (e.g. from the `streaks` table). Deliberately
// motivational rather than punitive — a 0-day streak reads as "start today,"
// never as a broken/red state (loss aversion applied ethically: absence of
// a flame is neutral, not a failure marker).
export default function StreakBadge({ current, longest, context = 'individual', size = 'md' }: StreakBadgeProps) {
  const tokens = resolveBrandTokens(context)
  const active = current > 0
  const isPersonalBest = active && longest != null && current >= longest && longest > 0

  return (
    <div
      className={`inline-flex items-center gap-2 rounded-full ${size === 'sm' ? 'px-2.5 py-1' : 'px-3.5 py-2'}`}
      style={{
        background: active ? `${tokens.warning}14` : tokens.surfaceSubtle,
        border: `1px solid ${active ? `${tokens.warning}40` : tokens.border}`,
      }}
    >
      {active ? <Flame size={size === 'sm' ? 14 : 16} aria-hidden="true" /> : <Sprout size={size === 'sm' ? 14 : 16} aria-hidden="true" />}
      <span className={`font-mono font-bold ${size === 'sm' ? 'text-xs' : 'text-sm'}`} style={{ color: active ? tokens.warning : tokens.textMuted }}>
        {active ? `${current}-day streak` : 'No active streak'}
      </span>
      {isPersonalBest && (
        <span className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: tokens.accentSecondary }}>
          Best
        </span>
      )}
    </div>
  )
}

import { resolveBrandTokens, type BrandContext } from '@/lib/design/theme'

interface StatCardProps {
  label: string
  value: string | number
  /** Signed delta text, e.g. "+12 this week" — color follows sign unless deltaTone overrides it. */
  delta?: string
  deltaTone?: 'success' | 'danger' | 'muted'
  context?: BrandContext
}

// Vytal V2 Milestone 3 — the KPI tile from the reference dashboard's top
// stat row (Total Members / Check-in Rate / Active Members / BCA Scans):
// label, one large number, an optional colored delta. Deliberately no
// built-in sparkline slot — callers that want one compose LineChartCard
// separately; most stat rows in this codebase don't have per-metric
// history to chart honestly.
export default function StatCard({ label, value, delta, deltaTone = 'success', context = 'gym' }: StatCardProps) {
  const tokens = resolveBrandTokens(context)
  const deltaColor = deltaTone === 'success' ? tokens.success : deltaTone === 'danger' ? tokens.danger : tokens.textMuted

  return (
    <div className="rounded-2xl p-4" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
      <div className="text-xs font-medium mb-2" style={{ color: tokens.textMuted }}>{label}</div>
      <div className="flex items-baseline justify-between gap-2">
        <div className="font-mono font-bold text-2xl" style={{ color: tokens.textPrimary }}>{value}</div>
        {delta && (
          <span className="text-[11px] font-mono font-semibold shrink-0" style={{ color: deltaColor }}>{delta}</span>
        )}
      </div>
    </div>
  )
}

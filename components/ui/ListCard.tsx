import type { ReactNode } from 'react'
import { resolveBrandTokens, type BrandContext } from '@/lib/design/theme'

export interface ListCardRow {
  id: string
  leading?: ReactNode
  primary: ReactNode
  secondary?: ReactNode
  trailing?: ReactNode
}

interface ListCardProps {
  title: string
  rows: ListCardRow[]
  emptyLabel?: string
  footerLabel?: string
  onFooterClick?: () => void
  context?: BrandContext
}

// Vytal V2 Milestone 3 — the reference's Recent Check-ins / Top Performers /
// Inactivity Alerts pattern: a titled card, a compact row list (leading
// avatar/icon, primary+secondary text, trailing value/status), and a
// "View all" footer action. One shared implementation for all three.
export default function ListCard({ title, rows, emptyLabel = 'Nothing here yet', footerLabel, onFooterClick, context = 'gym' }: ListCardProps) {
  const tokens = resolveBrandTokens(context)

  return (
    <div className="rounded-2xl overflow-hidden flex flex-col" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
      <div className="px-4 py-3.5 text-sm font-semibold" style={{ color: tokens.textPrimary, borderBottom: `1px solid ${tokens.border}` }}>
        {title}
      </div>

      {rows.length === 0 ? (
        <div className="px-4 py-8 text-center text-xs" style={{ color: tokens.textMuted }}>{emptyLabel}</div>
      ) : (
        <div className="flex-1">
          {rows.map(row => (
            <div key={row.id} className="flex items-center gap-3 px-4 py-2.5" style={{ borderTop: `1px solid ${tokens.border}` }}>
              {row.leading && <div className="shrink-0">{row.leading}</div>}
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium truncate" style={{ color: tokens.textPrimary }}>{row.primary}</div>
                {row.secondary && <div className="text-xs truncate" style={{ color: tokens.textMuted }}>{row.secondary}</div>}
              </div>
              {row.trailing && <div className="shrink-0 text-xs">{row.trailing}</div>}
            </div>
          ))}
        </div>
      )}

      {footerLabel && (
        <button
          type="button"
          onClick={onFooterClick}
          className="px-4 py-3 text-xs font-semibold text-center transition-colors hover:brightness-125"
          style={{ color: tokens.textSecondary, borderTop: `1px solid ${tokens.border}` }}
        >
          {footerLabel}
        </button>
      )}
    </div>
  )
}

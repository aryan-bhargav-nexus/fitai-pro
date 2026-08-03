import type { ReactNode } from 'react'
import { resolveBrandTokens, type BrandContext } from '@/lib/design/theme'
import { neutral } from '@/lib/design/primitives'

interface CoachTipProps {
  title: string
  children: ReactNode
  context?: BrandContext
  action?: { label: string; onClick: () => void }
}

// Phase 2 — the reserved slot for VYRA (Objective 7): a distinct visual
// language from Alert (which reports state) so a future AI-generated
// insight never gets mistaken for a system warning. No AI wiring here —
// callers pass static copy today; a future VYRA integration only needs to
// swap the `children` source, not this component.
export default function CoachTip({ title, children, context = 'individual', action }: CoachTipProps) {
  const tokens = resolveBrandTokens(context)
  return (
    <div
      className="flex gap-3 rounded-2xl p-4"
      style={{ background: `linear-gradient(135deg, ${tokens.accent}12, ${tokens.accentSecondary}12)`, border: `1px solid ${tokens.border}` }}
    >
      <div
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold"
        style={{ background: tokens.accentGradient, color: neutral[0] }}
      >
        ✦
      </div>
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: tokens.accent }}>VYRA</span>
          <span className="text-sm font-semibold" style={{ color: tokens.textPrimary }}>{title}</span>
        </div>
        <p className="text-sm leading-relaxed" style={{ color: tokens.textSecondary }}>{children}</p>
        {action && (
          <button
            onClick={action.onClick}
            className="mt-2 text-xs font-semibold underline-offset-2 hover:underline"
            style={{ color: tokens.accent }}
          >
            {action.label}
          </button>
        )}
      </div>
    </div>
  )
}

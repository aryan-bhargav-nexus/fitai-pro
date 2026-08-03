import type { ReactNode } from 'react'
import clsx from 'clsx'
import { resolveTokens, type ThemeContext } from '@/lib/design/memberTokens'

export type BadgeTone = 'default' | 'accent' | 'success' | 'warning' | 'danger'

interface BadgeProps {
  tone?: BadgeTone
  context?: ThemeContext
  children: ReactNode
  className?: string
}

// Vytal OS Phase 0 — a static status label (a count, a state word: "New",
// "Overdue", "Beta"), distinct from Chip which is interactive (filters,
// toggles) and Alert which is a full inline banner. Same tone vocabulary as
// Chip/Alert so a tone always means the same thing across primitives.
export default function Badge({ tone = 'default', context = 'individual', children, className }: BadgeProps) {
  const tokens = resolveTokens(context)
  const toneColor = { default: tokens.textSecondary, accent: tokens.accent, success: tokens.success, warning: tokens.warning, danger: tokens.danger }[tone]

  return (
    <span
      className={clsx('inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold leading-none', className)}
      style={{ background: `${toneColor}1f`, color: toneColor }}
    >
      {children}
    </span>
  )
}

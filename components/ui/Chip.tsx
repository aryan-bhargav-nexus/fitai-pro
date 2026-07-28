import type { ButtonHTMLAttributes, ReactNode } from 'react'
import clsx from 'clsx'
import { resolveTokens, type ThemeContext } from '@/lib/design/memberTokens'

export type ChipTone = 'default' | 'accent' | 'success' | 'warning' | 'danger'

interface ChipProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> {
  tone?: ChipTone
  context?: ThemeContext
  /** Toggled/active visual state — e.g. a selected filter or goal pill. */
  selected?: boolean
  onClick?: () => void
  children: ReactNode
}

// Phase 4A Step 5 — the one shared Chip, covering status badges, filter
// pills, and small toggle buttons (onboarding/profile-edit's goal/diet/
// experience pill groups, exercise status badges, filter rows). Renders as
// a <button> when `onClick` is supplied, a plain <span> otherwise — both
// share the exact same visual language.
export default function Chip({ tone = 'default', context = 'individual', selected, onClick, children, className, disabled, ...props }: ChipProps) {
  const tokens = resolveTokens(context)
  const toneColor = { default: tokens.textSecondary, accent: tokens.accent, success: tokens.success, warning: tokens.warning, danger: tokens.danger }[tone]
  const isInteractive = !!onClick

  const shared = clsx(
    'inline-flex items-center gap-1.5 rounded-full text-xs font-semibold px-3 py-1.5 transition-colors',
    isInteractive && 'min-h-[36px] disabled:opacity-40',
    className,
  )
  const shared_style = {
    background: selected ? `${toneColor}26` : tokens.surfaceSubtle,
    border: `1px solid ${selected ? toneColor : tokens.border}`,
    color: selected ? toneColor : tokens.textSecondary,
  }

  if (isInteractive) {
    return (
      <button type="button" onClick={onClick} disabled={disabled} className={shared} style={shared_style} {...props}>
        {children}
      </button>
    )
  }
  return (
    <span className={shared} style={shared_style}>
      {children}
    </span>
  )
}

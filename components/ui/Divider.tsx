import type { ReactNode } from 'react'
import clsx from 'clsx'
import { resolveBrandTokens, type BrandContext } from '@/lib/design/theme'

interface DividerProps {
  orientation?: 'horizontal' | 'vertical'
  /** Centered label text, e.g. an "OR" divider between two auth methods. Ignored when `orientation="vertical"`. */
  label?: ReactNode
  context?: BrandContext
  className?: string
}

// Vytal OS Phase 0 — first divider/rule primitive. Uses resolveBrandTokens
// (like DropdownMenu/Tooltip/Alert) rather than the member-app-only
// resolveTokens, since a plain rule is generic enough to render on the
// Trainer marketing surface too, not just Individual/Gym member screens.
// No Framer Motion / keyboard handling needed — a divider is presentational,
// not interactive.
export default function Divider({ orientation = 'horizontal', label, context = 'individual', className }: DividerProps) {
  const tokens = resolveBrandTokens(context)

  if (orientation === 'vertical') {
    return (
      <span
        role="separator"
        aria-orientation="vertical"
        className={clsx('inline-block w-px self-stretch', className)}
        style={{ background: tokens.border }}
      />
    )
  }

  if (label) {
    return (
      <div role="separator" aria-orientation="horizontal" className={clsx('flex items-center gap-3', className)}>
        <span className="h-px flex-1" style={{ background: tokens.border }} />
        <span className="shrink-0 text-xs font-medium" style={{ color: tokens.textMuted }}>
          {label}
        </span>
        <span className="h-px flex-1" style={{ background: tokens.border }} />
      </div>
    )
  }

  return <hr className={clsx('h-px w-full border-0', className)} style={{ background: tokens.border }} />
}

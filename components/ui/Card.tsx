import type { HTMLAttributes, CSSProperties } from 'react'
import clsx from 'clsx'
import { resolveTokens, type ThemeContext } from '@/lib/design/memberTokens'

export type CardVariant = 'default' | 'subtle' | 'interactive'

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant
  context?: ThemeContext
  padding?: 'sm' | 'md' | 'lg' | 'none'
}

const PADDING: Record<NonNullable<CardProps['padding']>, string> = {
  none: '',
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-6 md:p-8',
}

// Phase 4A Step 4 — the one shared Card. Deliberately restrained (Part F:
// "fitness app, not crypto dashboard") — a flat surface + a single hairline
// border, no glass/blur/glow by default. `variant="subtle"` drops the fill
// for a lower-emphasis nested card; `variant="interactive"` is for a
// card that is itself a link/button (adds a hover border, cursor).
export default function Card({ variant = 'default', context = 'individual', padding = 'md', className, style, children, ...props }: CardProps) {
  const tokens = resolveTokens(context)
  const surfaceStyle: CSSProperties =
    variant === 'subtle'
      ? { background: 'transparent', border: `1px solid ${tokens.border}` }
      : { background: tokens.surface, border: `1px solid ${tokens.border}` }

  return (
    <div
      className={clsx('rounded-2xl', PADDING[padding], variant === 'interactive' && 'transition-[filter] hover:brightness-110 active:brightness-95 motion-safe:active:scale-[0.99] motion-safe:transition-transform', className)}
      style={{ ...surfaceStyle, ...style }}
      {...props}
    >
      {children}
    </div>
  )
}

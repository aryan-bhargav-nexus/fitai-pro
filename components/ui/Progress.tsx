'use client'

import clsx from 'clsx'
import { resolveTokens, type ThemeContext } from '@/lib/design/memberTokens'

// Vytal OS Phase 0 — the one shared linear progress bar. Fill uses the same
// accentGradient the primary Button variant uses (Button.tsx's
// `variantStyle('primary', ...)`), so a progress bar and a primary CTA read
// as the same visual language. Framer Motion isn't needed here — a CSS
// `transition-[width]` covers the one animatable property, and
// `motion-reduce:transition-none` mirrors Button's own reduced-motion
// handling for the equivalent case (a purely presentational width change,
// not a mount/unmount enter-exit that AnimatePresence would be for).
interface ProgressProps {
  value: number
  max?: number
  context?: ThemeContext
  className?: string
  /** Accessible label for the progressbar when no visible text labels it. */
  label?: string
}

export default function Progress({ value, max = 100, context = 'individual', className, label }: ProgressProps) {
  const tokens = resolveTokens(context)
  const pct = max <= 0 ? 0 : Math.min(100, Math.max(0, (value / max) * 100))

  return (
    <div
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-label={label}
      className={clsx('h-2 w-full overflow-hidden rounded-pill', className)}
      style={{ background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}` }}
    >
      <div
        className="h-full rounded-pill transition-[width] duration-300 ease-out motion-reduce:transition-none"
        style={{ width: `${pct}%`, background: tokens.accentGradient }}
      />
    </div>
  )
}

'use client'

import { forwardRef } from 'react'
import type { SelectHTMLAttributes } from 'react'
import clsx from 'clsx'
import { ChevronDown } from 'lucide-react'
import { resolveTokens, type ThemeContext } from '@/lib/design/memberTokens'

// Vytal OS Phase 0 — the one shared Select. Wraps a native <select> restyled
// with a custom chevron rather than reimplementing a listbox widget: native
// select already gives correct keyboard (arrow keys, type-ahead), screen-
// reader, and mobile (native picker sheet on iOS/Android) behavior for free,
// matching the "prefer native elements" rule and Input.tsx's own approach
// (context/error props, resolveTokens palette, text-base to avoid iOS
// zoom-on-focus).
interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  context?: ThemeContext
  error?: string
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { context = 'individual', error, className, style, children, ...props },
  ref,
) {
  const tokens = resolveTokens(context)
  return (
    <div className="relative">
      <select
        ref={ref}
        className={clsx(
          'w-full appearance-none rounded-input px-3.5 py-3 pr-10 text-base min-h-[48px] disabled:opacity-40 transition-colors',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30',
          className,
        )}
        style={{ background: tokens.surface, border: `1px solid ${error ? tokens.danger : tokens.border}`, color: tokens.textPrimary, ...style }}
        aria-invalid={!!error || undefined}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        size={18}
        className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2"
        style={{ color: tokens.textSecondary }}
        aria-hidden="true"
      />
    </div>
  )
})

export default Select

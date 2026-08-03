'use client'

import { forwardRef } from 'react'
import type { InputHTMLAttributes } from 'react'
import { Search, X } from 'lucide-react'
import clsx from 'clsx'
import { Input } from './Input'
import { resolveTokens, type ThemeContext } from '@/lib/design/memberTokens'

interface SearchInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  context?: ThemeContext
  /** Called when the clear (X) button is pressed. The button only renders when `value` is non-empty. */
  onClear?: () => void
}

// Design-system foundation — Input.tsx plus a leading Search icon and a
// trailing clear button, matching how a search field wants to behave
// everywhere in the app. Deliberately built on top of Input rather than
// duplicating its background/border/focus-ring styling — this file only
// adds the icon affordances and the extra horizontal padding they need.
const SearchInput = forwardRef<HTMLInputElement, SearchInputProps>(function SearchInput(
  { context = 'individual', onClear, value, className, ...props },
  ref,
) {
  const tokens = resolveTokens(context)
  const hasValue = typeof value === 'string' ? value.length > 0 : value != null

  return (
    <div className="relative w-full">
      <Search
        size={18}
        aria-hidden="true"
        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2"
        style={{ color: tokens.textMuted }}
      />
      <Input
        ref={ref}
        type="search"
        context={context}
        value={value}
        className={clsx('pl-10', hasValue && onClear && 'pr-10', className)}
        {...props}
      />
      {hasValue && onClear && (
        <button
          type="button"
          onClick={onClear}
          aria-label="Clear search"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center h-7 w-7 rounded-full transition-colors hover:brightness-125 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          style={{ color: tokens.textMuted }}
        >
          <X size={15} />
        </button>
      )}
    </div>
  )
})

export default SearchInput

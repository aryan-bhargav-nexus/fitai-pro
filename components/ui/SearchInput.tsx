'use client'

import { forwardRef, useEffect, useRef } from 'react'
import type { InputHTMLAttributes, KeyboardEvent } from 'react'
import { Search, X } from 'lucide-react'
import clsx from 'clsx'
import { Input } from './Input'
import { resolveTokens, type ThemeContext } from '@/lib/design/memberTokens'

interface SearchInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  context?: ThemeContext
  /** Called when the clear (X) button is pressed, or Escape is pressed while the field has a value. The button only renders when `value` is non-empty. */
  onClear?: () => void
  /** Fires `debounceMs` after the user stops typing — use this instead of `onChange` for anything that triggers a fetch. */
  onDebouncedChange?: (value: string) => void
  /** Delay before `onDebouncedChange` fires. Defaults to 300ms. */
  debounceMs?: number
}

// Design-system foundation — Input.tsx plus a leading Search icon and a
// trailing clear button, matching how a search field wants to behave
// everywhere in the app. Deliberately built on top of Input rather than
// duplicating its background/border/focus-ring styling — this file only
// adds the icon affordances and the extra horizontal padding they need.
const SearchInput = forwardRef<HTMLInputElement, SearchInputProps>(function SearchInput(
  { context = 'individual', onClear, onDebouncedChange, debounceMs = 300, value, onChange, onKeyDown, className, ...props },
  ref,
) {
  const tokens = resolveTokens(context)
  const hasValue = typeof value === 'string' ? value.length > 0 : value != null
  const debounceTimer = useRef<ReturnType<typeof setTimeout>>()

  useEffect(() => () => clearTimeout(debounceTimer.current), [])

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
        onChange={(e) => {
          onChange?.(e)
          if (onDebouncedChange) {
            const nextValue = e.target.value
            clearTimeout(debounceTimer.current)
            debounceTimer.current = setTimeout(() => onDebouncedChange(nextValue), debounceMs)
          }
        }}
        onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
          onKeyDown?.(e)
          if (e.key === 'Escape' && hasValue && onClear) {
            clearTimeout(debounceTimer.current)
            onClear()
          }
        }}
        className={clsx('pl-10', hasValue && onClear && 'pr-10', className)}
        {...props}
      />
      {hasValue && onClear && (
        <button
          type="button"
          onClick={() => {
            clearTimeout(debounceTimer.current)
            onClear()
          }}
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

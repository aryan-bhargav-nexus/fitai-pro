'use client'

import { forwardRef, useEffect, useId, useRef } from 'react'
import type { CSSProperties, InputHTMLAttributes, MutableRefObject, ReactNode } from 'react'
import { Check, Minus } from 'lucide-react'
import clsx from 'clsx'
import { resolveTokens, type ThemeContext } from '@/lib/design/memberTokens'
import { InputError } from './Input'

interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'size'> {
  context?: ThemeContext
  error?: string
  /** Not a real HTML attribute (browsers only expose it as a DOM property) — applied imperatively via a ref effect below. */
  indeterminate?: boolean
  label?: ReactNode
}

// Vytal OS Phase 0 — first checkbox primitive in the repo. Native
// <input type="checkbox"> restyled with a custom box: the real input stays
// interactive but visually transparent, stacked under a decorative box +
// icon pair that react to it purely via the `:checked`/`:indeterminate`
// pseudo-classes (Tailwind's `peer-*` variants), so label-click, Space-to-
// toggle, and screen-reader semantics all stay 100% native — only paint
// changes, matching the "prefer native elements over ARIA reimplementation"
// rule. `error` mirrors Input.tsx's prop and reuses its InputError message.
const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { context = 'individual', error, indeterminate, label, className, id, disabled, style, ...props },
  ref,
) {
  const tokens = resolveTokens(context)
  const innerRef = useRef<HTMLInputElement | null>(null)
  const autoId = useId()
  const inputId = id ?? autoId

  useEffect(() => {
    if (innerRef.current) innerRef.current.indeterminate = !!indeterminate
  }, [indeterminate])

  const setRefs = (el: HTMLInputElement | null) => {
    innerRef.current = el
    if (typeof ref === 'function') ref(el)
    else if (ref) (ref as MutableRefObject<HTMLInputElement | null>).current = el
  }

  const accent = error ? tokens.danger : tokens.accent

  return (
    <div className={className}>
      <label
        htmlFor={inputId}
        className={clsx('inline-flex items-start gap-2.5 select-none', disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer')}
      >
        <span
          className="relative inline-flex h-5 w-5 shrink-0"
          style={{ '--cb-accent': accent } as CSSProperties}
        >
          <input
            ref={setRefs}
            id={inputId}
            type="checkbox"
            disabled={disabled}
            aria-invalid={!!error || undefined}
            className="peer absolute inset-0 h-5 w-5 cursor-pointer opacity-0 disabled:cursor-not-allowed"
            style={style}
            {...props}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-md border transition-colors peer-checked:border-[var(--cb-accent)] peer-checked:bg-[var(--cb-accent)] peer-indeterminate:border-[var(--cb-accent)] peer-indeterminate:bg-[var(--cb-accent)] peer-focus-visible:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-white/40"
            style={{ borderColor: tokens.border, background: tokens.surface }}
          />
          <Check
            aria-hidden="true"
            size={14}
            strokeWidth={3}
            className="pointer-events-none absolute inset-0 m-auto scale-50 text-white opacity-0 transition-all peer-checked:scale-100 peer-checked:opacity-100"
          />
          <Minus
            aria-hidden="true"
            size={14}
            strokeWidth={3}
            className="pointer-events-none absolute inset-0 m-auto scale-50 text-white opacity-0 transition-all peer-indeterminate:scale-100 peer-indeterminate:opacity-100"
          />
        </span>
        {label && (
          <span className="text-sm" style={{ color: tokens.textPrimary }}>
            {label}
          </span>
        )}
      </label>
      <InputError>{error}</InputError>
    </div>
  )
})

export default Checkbox

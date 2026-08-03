'use client'

import { forwardRef, useId } from 'react'
import type { CSSProperties, InputHTMLAttributes, ReactNode } from 'react'
import clsx from 'clsx'
import { resolveTokens, type ThemeContext } from '@/lib/design/memberTokens'
import { InputError } from './Input'

interface RadioProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'size'> {
  context?: ThemeContext
  label?: ReactNode
}

// Vytal OS Phase 0 — first radio primitive in the repo. Native
// <input type="radio"> restyled the same way Checkbox is: the real input
// stays interactive but transparent, a decorative ring + dot react to it via
// the `:checked` pseudo-class (Tailwind `peer-checked:`), so keyboard
// arrow-key roving between same-`name` radios, Space/click toggling, and
// screen-reader semantics are all native — zero custom key handling needed.
const Radio = forwardRef<HTMLInputElement, RadioProps>(function Radio(
  { context = 'individual', label, className, id, disabled, style, ...props },
  ref,
) {
  const tokens = resolveTokens(context)
  const autoId = useId()
  const inputId = id ?? autoId

  return (
    <label
      htmlFor={inputId}
      className={clsx('inline-flex items-center gap-2.5 select-none', disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer', className)}
      style={{ '--rd-accent': tokens.accent } as CSSProperties}
    >
      <span className="relative inline-flex h-5 w-5 shrink-0">
        <input
          ref={ref}
          id={inputId}
          type="radio"
          disabled={disabled}
          className="peer absolute inset-0 h-5 w-5 cursor-pointer opacity-0 disabled:cursor-not-allowed"
          style={style}
          {...props}
        />
        <span
          aria-hidden="true"
          className={clsx(
            'pointer-events-none absolute inset-0 rounded-full border transition-colors',
            'after:absolute after:inset-0 after:m-auto after:h-2.5 after:w-2.5 after:scale-0 after:rounded-full after:bg-[var(--rd-accent)] after:transition-transform',
            'peer-checked:border-[var(--rd-accent)] peer-checked:after:scale-100',
            'peer-focus-visible:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-white/40',
          )}
          style={{ borderColor: tokens.border, background: tokens.surface }}
        />
      </span>
      {label && (
        <span className="text-sm" style={{ color: tokens.textPrimary }}>
          {label}
        </span>
      )}
    </label>
  )
})

export interface RadioOption {
  value: string
  label: ReactNode
  disabled?: boolean
}

interface RadioGroupProps {
  name: string
  options: RadioOption[]
  value?: string
  onChange?: (value: string) => void
  context?: ThemeContext
  /** Accessible name for the group's <fieldset> — required since a group of radios needs one shared label distinct from each option's own label. */
  legend: string
  /** Visually hides the legend while keeping it in the accessibility tree (e.g. when a heading elsewhere already labels the group). */
  hideLegend?: boolean
  error?: string
  disabled?: boolean
  className?: string
  /** Layout of the option list. Defaults to a vertical stack. */
  orientation?: 'vertical' | 'horizontal'
}

// The compound-component half of this file — manages `name`/`value`/
// `onChange` for a set of Radio options. Roving tabindex is handled for
// free by the browser because every Radio shares the same native `name`:
// Tab enters/leaves the group once, and native radios already implement
// arrow-key movement between same-name siblings.
export function RadioGroup({
  name,
  options,
  value,
  onChange,
  context = 'individual',
  legend,
  hideLegend,
  error,
  disabled,
  className,
  orientation = 'vertical',
}: RadioGroupProps) {
  return (
    <fieldset className={className}>
      <legend className={clsx('mb-2 text-sm font-medium', hideLegend && 'sr-only')} style={{ color: resolveTokens(context).textSecondary }}>
        {legend}
      </legend>
      <div className={clsx('flex gap-3', orientation === 'vertical' ? 'flex-col' : 'flex-row flex-wrap items-center')}>
        {options.map((option) => (
          <Radio
            key={option.value}
            context={context}
            name={name}
            value={option.value}
            label={option.label}
            checked={value === option.value}
            disabled={disabled || option.disabled}
            onChange={() => onChange?.(option.value)}
          />
        ))}
      </div>
      <InputError>{error}</InputError>
    </fieldset>
  )
}

export default Radio

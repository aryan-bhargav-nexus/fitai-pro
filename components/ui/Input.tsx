'use client'

import { forwardRef } from 'react'
import type { InputHTMLAttributes, TextareaHTMLAttributes } from 'react'
import clsx from 'clsx'
import { resolveTokens, type ThemeContext } from '@/lib/design/memberTokens'
import { red } from '@/lib/design/primitives'

// Phase 4A Step 6 — shared Input/Textarea for the member app's own forms
// (profile edits, VYRA regeneration change-request, onboarding free-text).
// NOT wired into workout-logging's numeric set inputs (components/workout/
// SetRow.tsx) — those are safety-sensitive functional UI this phase must
// keep byte-for-byte equivalent, per an explicit instruction, so they stay
// on their own hand-tuned markup rather than risk a behavior change here.
//
// text-base (16px), not text-sm, is deliberate: iOS Safari auto-zooms the
// viewport on focusing any input smaller than 16px, which is a real,
// previously-unaddressed mobile papercut this fixes for every adopter.
interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  context?: ThemeContext
  error?: string
  /** Marks the field as passed validation — e.g. after a debounced availability check. Ignored when `error` is set. */
  valid?: boolean
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { context = 'individual', error, valid, className, style, ...props },
  ref,
) {
  const tokens = resolveTokens(context)
  const borderColor = error ? tokens.danger : valid ? tokens.success : tokens.border
  return (
    <input
      ref={ref}
      className={clsx(
        'w-full rounded-xl px-3.5 py-3 text-base min-h-[48px] placeholder:text-white/25 disabled:opacity-40 transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30',
        className,
      )}
      style={{ background: tokens.surface, border: `1px solid ${borderColor}`, color: tokens.textPrimary, ...style }}
      aria-invalid={!!error || undefined}
      {...props}
    />
  )
})

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  context?: ThemeContext
  error?: string
  valid?: boolean
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { context = 'individual', error, valid, className, style, rows = 3, ...props },
  ref,
) {
  const tokens = resolveTokens(context)
  const borderColor = error ? tokens.danger : valid ? tokens.success : tokens.border
  return (
    <textarea
      ref={ref}
      rows={rows}
      className={clsx(
        'w-full rounded-xl px-3.5 py-3 text-base resize-none placeholder:text-white/25 disabled:opacity-40 transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30',
        className,
      )}
      style={{ background: tokens.surface, border: `1px solid ${borderColor}`, color: tokens.textPrimary, ...style }}
      aria-invalid={!!error || undefined}
      {...props}
    />
  )
})

export function InputError({ children }: { children?: string }) {
  if (!children) return null
  return <p className="text-xs mt-1.5" style={{ color: red[400] }}>{children}</p>
}

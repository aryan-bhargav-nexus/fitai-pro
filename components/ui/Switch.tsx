'use client'

import { useState } from 'react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import clsx from 'clsx'
import { MOTION_FAST } from '@/lib/motion'
import { resolveTokens, type ThemeContext } from '@/lib/design/memberTokens'
import { neutral } from '@/lib/design/primitives'

interface SwitchProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onChange' | 'type' | 'role' | 'children'> {
  checked?: boolean
  defaultChecked?: boolean
  onChange?: (checked: boolean) => void
  label?: ReactNode
  context?: ThemeContext
}

// Vytal OS Phase 0 — first toggle-switch primitive. Deliberately NOT a
// restyled <input type="checkbox"> (unlike Checkbox.tsx): the WAI-ARIA
// switch pattern is a distinct widget from checkbox semantics (announces
// "on/off", not "checked/unchecked"), so this follows ThemeToggle.tsx's
// existing role="switch"/aria-checked precedent generalized into a
// pill-track+thumb control, on a real <button> so Space/Enter activation
// and focus handling come from native button semantics for free — no
// hand-rolled key handling needed. Supports both controlled (`checked`+
// `onChange`) and uncontrolled (`defaultChecked`) usage, mirroring how
// native form controls behave.
export default function Switch({
  checked,
  defaultChecked,
  onChange,
  label,
  context = 'individual',
  disabled,
  id,
  className,
  ...props
}: SwitchProps) {
  const tokens = resolveTokens(context)
  const reducedMotion = useReducedMotion()
  const isControlled = checked !== undefined
  const [internalChecked, setInternalChecked] = useState(!!defaultChecked)
  const isChecked = isControlled ? checked : internalChecked

  const toggle = () => {
    if (disabled) return
    const next = !isChecked
    if (!isControlled) setInternalChecked(next)
    onChange?.(next)
  }

  return (
    <span className={clsx('inline-flex items-center gap-2.5', className)}>
      <button
        type="button"
        id={id}
        role="switch"
        aria-checked={isChecked}
        disabled={disabled}
        onClick={toggle}
        className="relative inline-flex h-6 w-11 shrink-0 items-center rounded-pill transition-colors disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        style={{
          background: isChecked ? tokens.accent : tokens.surfaceSubtle,
          border: `1px solid ${isChecked ? tokens.accent : tokens.border}`,
        }}
        {...props}
      >
        <motion.span
          className="h-4 w-4 rounded-full shadow-elevation-1"
          style={{ background: neutral[0] }}
          animate={{ x: isChecked ? 21 : 3 }}
          transition={reducedMotion ? { duration: 0 } : MOTION_FAST}
        />
      </button>
      {label && (
        <label
          htmlFor={id}
          onClick={toggle}
          className={clsx('text-sm', disabled ? 'cursor-not-allowed opacity-40' : 'cursor-pointer')}
          style={{ color: tokens.textPrimary }}
        >
          {label}
        </label>
      )}
    </span>
  )
}

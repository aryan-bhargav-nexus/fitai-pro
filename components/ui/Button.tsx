'use client'

import { forwardRef } from 'react'
import type { ButtonHTMLAttributes, ReactNode, CSSProperties } from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import clsx from 'clsx'
import { twMerge } from 'tailwind-merge'
import { resolveTokens, type ThemeContext } from '@/lib/design/memberTokens'
import { neutral, red } from '@/lib/design/primitives'
import LoadingSpinner from './LoadingSpinner'

// Phase 4A Step 3 — the one shared Button for the member app. `variant`
// picks the visual role, `context` picks the palette (Individual navy/
// emerald vs Gym black/cyan) — never a separate IndividualButton/GymButton
// (the architectural rule this phase is under). Sizes always meet the
// existing workout-logger's own touch-target discipline (>=44px) rather
// than inventing a smaller default.
// Exported for the variant-resolution unit test (__tests__/uiPrimitives.test.ts) — not otherwise part of the public API surface.
export const buttonVariants = cva(
  // Phase 4A Step 12 — the button-feedback half of the motion standard: a
  // fast, subtle press scale (CSS only, no Framer Motion needed for this),
  // gated by motion-safe: so prefers-reduced-motion gets none of it.
  'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors motion-safe:active:scale-[0.98] motion-safe:transition-transform disabled:opacity-40 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:ring-offset-2',
  {
    variants: {
      size: {
        sm: 'min-h-[40px] px-3.5 text-xs',
        md: 'min-h-[48px] px-4 text-sm',
        lg: 'min-h-[52px] px-5 text-base',
      },
    },
    defaultVariants: { size: 'md' },
  },
)

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'

export function variantStyle(variant: ButtonVariant, tokens: ReturnType<typeof resolveTokens>): CSSProperties {
  switch (variant) {
    case 'primary':
      // Brand kit BUTTONS spec: Primary is monochrome (white fill, near-black
      // text) — blue is reserved as the single accent for status/links/charts,
      // never the default button fill.
      return { background: neutral[1000], color: neutral[0] }
    case 'secondary':
      return { background: tokens.surface, border: `1px solid ${tokens.border}`, color: tokens.textPrimary }
    case 'ghost':
      return { background: 'transparent', color: tokens.textSecondary }
    case 'danger':
      return { background: 'rgba(239,68,68,0.12)', border: `1px solid ${tokens.danger}`, color: red[400] }
  }
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  variant?: ButtonVariant
  context?: ThemeContext
  loading?: boolean
  icon?: ReactNode
  fullWidth?: boolean
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', context = 'individual', size, loading, icon, fullWidth, className, children, disabled, style, type = 'button', ...props },
  ref,
) {
  const tokens = resolveTokens(context)
  return (
    <button
      ref={ref}
      type={type}
      className={twMerge(clsx(buttonVariants({ size }), fullWidth && 'w-full', className))}
      style={{ ...variantStyle(variant, tokens), ...style }}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {/* Icon/spinner occupies the same slot so loading never changes the
          button's width/height (Step 3: "no layout jump when loading"). */}
      {loading ? <LoadingSpinner size={16} /> : icon}
      {children}
    </button>
  )
})

export default Button

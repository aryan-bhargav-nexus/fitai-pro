'use client'

import { useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { MOTION_POPOVER } from '@/lib/motion'
import { resolveBrandTokens, type BrandContext } from '@/lib/design/theme'

interface TooltipProps {
  label: string
  children: ReactNode
  context?: BrandContext
  /** Which side of the trigger the tooltip renders on. Defaults to top. */
  side?: 'top' | 'bottom'
}

// Foundation Phase 1 — a minimal, accessible tooltip. Hand-rolled rather
// than adding a new @radix-ui/react-tooltip dependency: the interaction
// surface is small (hover/focus show, Escape/blur hide, aria-describedby
// linking) and matches the same "hand-roll, document why" approach already
// taken for Sheet. Shows on both mouse hover AND keyboard focus so it never
// becomes a hover-only, keyboard-inaccessible affordance.
export default function Tooltip({ label, children, context = 'individual', side = 'top' }: TooltipProps) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const tokens = resolveBrandTokens(context)
  const reducedMotion = useReducedMotion()

  const show = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current)
    timeoutRef.current = setTimeout(() => setOpen(true), 200)
  }
  const hide = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current)
    setOpen(false)
  }

  return (
    <span
      className="relative inline-flex"
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
      onKeyDown={(e) => e.key === 'Escape' && hide()}
    >
      <span aria-describedby={open ? id : undefined}>{children}</span>
      <AnimatePresence>
        {open && (
          <motion.span
            role="tooltip"
            id={id}
            initial={{ opacity: 0, y: reducedMotion ? 0 : side === 'top' ? 4 : -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={reducedMotion ? { duration: 0 } : MOTION_POPOVER}
            className="pointer-events-none absolute left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium shadow-elevation-2"
            style={{
              background: tokens.surfaceElevated,
              border: `1px solid ${tokens.border}`,
              color: tokens.textPrimary,
              ...(side === 'top' ? { bottom: 'calc(100% + 8px)' } : { top: 'calc(100% + 8px)' }),
            }}
          >
            {label}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  )
}

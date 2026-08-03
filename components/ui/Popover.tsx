'use client'

import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import clsx from 'clsx'
import { MOTION_POPOVER } from '@/lib/motion'
import { resolveBrandTokens, type BrandContext } from '@/lib/design/theme'

interface PopoverProps {
  trigger: ReactNode
  children: ReactNode
  context?: BrandContext
  align?: 'start' | 'end'
  className?: string
}

// Vytal OS Phase 0 — the generic floating-content-on-click primitive.
// Structurally the same shell as DropdownMenu.tsx (click-outside + Escape
// close, focus restored to the trigger on close) reused as-is per the
// conventions doc — the only real difference is content is arbitrary
// `children` instead of a fixed `items` list, so there's no roving
// menuitem focus list to manage: focus simply moves into the panel on open
// (to its first focusable element, falling back to the panel itself) and
// the browser's natural Tab order takes over from there, same as any other
// floating panel of arbitrary content (WAI-ARIA "Dialog" tab-containment is
// deliberately NOT applied here — a non-modal popover should let Tab exit
// past its contents into the rest of the page).
export default function Popover({ trigger, children, context = 'individual', align = 'end', className }: PopoverProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const tokens = resolveBrandTokens(context)
  const reducedMotion = useReducedMotion()

  useEffect(() => {
    if (!open) return
    const previouslyFocused = document.activeElement as HTMLElement | null
    const focusable = panelRef.current?.querySelector<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    )
    ;(focusable ?? panelRef.current)?.focus()

    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
      previouslyFocused?.focus?.()
    }
  }, [open])

  return (
    <div className="relative inline-block" ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded-lg"
      >
        {trigger}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            ref={panelRef}
            tabIndex={-1}
            initial={{ opacity: 0, y: reducedMotion ? 0 : -4, scale: reducedMotion ? 1 : 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: reducedMotion ? 0 : -4, scale: reducedMotion ? 1 : 0.98 }}
            transition={reducedMotion ? { duration: 0 } : MOTION_POPOVER}
            className={clsx(
              'absolute z-[20] mt-2 min-w-[200px] rounded-xl p-3 shadow-elevation-2 outline-none',
              align === 'end' ? 'right-0' : 'left-0',
              className,
            )}
            style={{ background: tokens.surfaceElevated, border: `1px solid ${tokens.border}` }}
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

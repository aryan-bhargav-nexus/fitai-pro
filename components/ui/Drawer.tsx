'use client'

import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import clsx from 'clsx'
import { MOTION_SHEET_SPRING } from '@/lib/motion'
import { resolveBrandTokens, type BrandContext } from '@/lib/design/theme'
import { trapTabKey } from '@/lib/hooks/useFocusTrap'

interface DrawerProps {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  context?: BrandContext
  /** Which edge the panel slides in from. */
  side?: 'left' | 'right'
  /** Panel width — Drawer is always full-height, unlike Sheet's bottom-sheet sizing. */
  widthClassName?: string
  /** Blocks backdrop click / Escape — mirrors Sheet's `preventClose` guard. */
  preventClose?: boolean
  /** Hides the built-in title heading when the content renders its own. */
  hideTitle?: boolean
}

// Design-system foundation phase — Drawer is the side-sliding sibling of
// Sheet.tsx: same hand-rolled a11y shell (focus trap on open via panel
// autofocus, Escape to close, body-scroll lock, focus restore on close,
// role="dialog" aria-modal="true", reduced-motion branching) but anchored to
// a full-height left/right edge instead of Sheet's bottom-anchored (mobile) /
// centered (desktop) panel. z-[40] = zLayer.drawer in
// lib/design/primitives.ts.
export default function Drawer({ open, onClose, title, children, context = 'individual', side = 'right', widthClassName = 'w-full sm:w-[400px]', preventClose, hideTitle }: DrawerProps) {
  const tokens = resolveBrandTokens(context)
  const reducedMotion = useReducedMotion()
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const previouslyFocused = document.activeElement as HTMLElement | null
    panelRef.current?.focus()

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !preventClose) onClose()
      trapTabKey(e, panelRef.current)
    }
    document.addEventListener('keydown', onKeyDown)

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      previouslyFocused?.focus?.()
    }
  }, [open, preventClose, onClose])

  const fastFade = { duration: reducedMotion ? 0 : 0.2 }
  const panelTransition = reducedMotion ? { duration: 0 } : MOTION_SHEET_SPRING
  const offscreenX = side === 'left' ? '-100%' : '100%'
  const panelInitial = reducedMotion ? { opacity: 0 } : { x: offscreenX }
  const panelAnimate = reducedMotion ? { opacity: 1 } : { x: 0 }
  const panelExit = reducedMotion ? { opacity: 0 } : { x: offscreenX }

  return (
    <AnimatePresence>
      {open && (
        <div className={clsx('fixed inset-0 z-[40] flex', side === 'left' ? 'justify-start' : 'justify-end')} role="dialog" aria-label={title} aria-modal="true">
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={fastFade}
            className="absolute inset-0 bg-black/60"
            onClick={preventClose ? undefined : onClose}
          />
          <motion.div
            ref={panelRef}
            tabIndex={-1}
            initial={panelInitial} animate={panelAnimate} exit={panelExit}
            transition={panelTransition}
            className={clsx(
              'relative h-full max-h-dvh overflow-y-auto p-6 outline-none',
              side === 'left' ? 'rounded-r-sheet' : 'rounded-l-sheet',
              'pb-[calc(1.5rem+env(safe-area-inset-bottom))]',
              widthClassName,
            )}
            style={{ background: tokens.surfaceElevated, border: `1px solid ${tokens.border}` }}
          >
            {!hideTitle && <h2 className="text-white font-syne font-bold text-lg mb-3">{title}</h2>}
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}

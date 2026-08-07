'use client'

import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import clsx from 'clsx'
import { MOTION_SHEET_SPRING } from '@/lib/motion'
import { resolveTokens, type ThemeContext } from '@/lib/design/memberTokens'
import { trapTabKey } from '@/lib/hooks/useFocusTrap'

interface SheetProps {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  context?: ThemeContext
  /** Panel width at the sm:+ (centered-dialog) breakpoint. */
  widthClassName?: string
  /** Blocks backdrop click / Escape — e.g. while a request is in flight, mirroring ConfirmSheet's existing `loading` guard. */
  preventClose?: boolean
  /** Hides the built-in title heading when the content renders its own (RegeneratePlanSheet's success state, for one). */
  hideTitle?: boolean
}

// Phase 4A Step 7 — the one shared bottom-sheet-on-mobile / centered-dialog-
// on-desktop shell, consolidating the backdrop+motion+panel chrome
// previously duplicated between ConfirmSheet and RegeneratePlanSheet (each
// content's own state/logic is untouched — only the surrounding shell moved
// here). VyraOverlay is deliberately NOT built on this: it's a persistent
// chat panel, not a modal confirm dialog, and this phase must not risk the
// VYRA proposal-confirmation flow.
//
// Hand-rolled rather than wrapping @radix-ui/react-dialog (installed but
// unused) — combining Radix's forceMount with Framer Motion's exit
// animations is a real integration that needs interactive verification this
// session couldn't perform (no browser available); this keeps the exact
// backdrop/aria-dialog shape the two existing sheets already shipped with,
// adding only what they were genuinely missing: Escape handling, a body
// scroll lock, initial panel focus + focus restore on close, and explicit
// reduced-motion handling. Radix remains available for a future,
// browser-verified upgrade of this same component.
export default function Sheet({ open, onClose, title, children, context = 'individual', widthClassName = 'sm:w-[440px]', preventClose, hideTitle }: SheetProps) {
  const tokens = resolveTokens(context)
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
  const panelInitial = reducedMotion ? { opacity: 0 } : { y: '100%' }
  const panelAnimate = reducedMotion ? { opacity: 1 } : { y: 0 }
  const panelExit = reducedMotion ? { opacity: 0 } : { y: '100%' }

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[40] flex items-end sm:items-center sm:justify-center" role="dialog" aria-label={title} aria-modal="true">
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
              'relative w-full max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-6 outline-none',
              'pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pb-6',
              widthClassName,
            )}
            style={{ background: tokens.background, border: `1px solid ${tokens.border}` }}
          >
            {!hideTitle && <h2 className="text-white font-syne font-bold text-lg mb-3">{title}</h2>}
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}

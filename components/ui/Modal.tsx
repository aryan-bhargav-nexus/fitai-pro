'use client'

import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import clsx from 'clsx'
import { MOTION_SHEET_SPRING } from '@/lib/motion'
import { resolveBrandTokens, type BrandContext } from '@/lib/design/theme'
import { trapTabKey } from '@/lib/hooks/useFocusTrap'

interface ModalProps {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  context?: BrandContext
  /** Panel width — Modal is always centered regardless of viewport, unlike Sheet's bottom-sheet-on-mobile behavior. */
  widthClassName?: string
  /** Blocks backdrop click / Escape — e.g. while a request is in flight, mirroring Sheet's `preventClose` guard. */
  preventClose?: boolean
  /** Hides the built-in title heading when the content renders its own. */
  hideTitle?: boolean
}

// Design-system foundation phase — Modal is the centered-dialog sibling of
// Sheet.tsx: same hand-rolled a11y shell (focus trap on open via panel
// autofocus, Escape to close, body-scroll lock, focus restore on close,
// role="dialog" aria-modal="true", reduced-motion branching) but always
// centered at every viewport (no bottom-sheet-on-mobile collapse) and with a
// scale+fade entrance instead of Sheet's slide-up-from-bottom. Reuses
// MOTION_SHEET_SPRING for the panel transition so Modal and Sheet feel like
// the same family, just a different entrance vector. z-[40] = zLayer.modal
// in lib/design/primitives.ts.
export default function Modal({ open, onClose, title, children, context = 'individual', widthClassName = 'sm:w-[440px]', preventClose, hideTitle }: ModalProps) {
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
  const panelInitial = reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }
  const panelAnimate = reducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }
  const panelExit = reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[40] flex items-center justify-center p-4" role="dialog" aria-label={title} aria-modal="true">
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
              'relative w-full max-h-[90dvh] overflow-y-auto rounded-sheet p-6 outline-none',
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

'use client'

import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import clsx from 'clsx'
import { MOTION_POPOVER } from '@/lib/motion'
import { resolveBrandTokens, type BrandContext } from '@/lib/design/theme'

export interface DropdownMenuItem {
  label: ReactNode
  onSelect: () => void
  tone?: 'default' | 'danger'
  disabled?: boolean
}

interface DropdownMenuProps {
  trigger: ReactNode
  items: DropdownMenuItem[]
  context?: BrandContext
  align?: 'start' | 'end'
}

// Foundation Phase 1 — the one shared dropdown/menu, following the same
// hand-rolled-with-full-a11y approach as Sheet.tsx (Escape to close,
// click-outside to close, focus returns to the trigger, arrow-key roving
// focus between items). Small enough that Radix's dropdown-menu package
// (not currently a dependency) isn't worth adding for this phase — Tabs
// already covers the one case where Radix genuinely saves meaningful
// keyboard-handling code.
export default function DropdownMenu({ trigger, items, context = 'individual', align = 'end' }: DropdownMenuProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([])
  const tokens = resolveBrandTokens(context)
  const reducedMotion = useReducedMotion()

  useEffect(() => {
    if (!open) return
    itemRefs.current[0]?.focus()

    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        const enabled = itemRefs.current.filter((el): el is HTMLButtonElement => !!el)
        const currentIndex = enabled.findIndex((el) => el === document.activeElement)
        const nextIndex = e.key === 'ArrowDown'
          ? (currentIndex + 1) % enabled.length
          : (currentIndex - 1 + enabled.length) % enabled.length
        enabled[nextIndex]?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div className="relative inline-block" ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded-lg"
      >
        {trigger}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: reducedMotion ? 0 : -4, scale: reducedMotion ? 1 : 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: reducedMotion ? 0 : -4, scale: reducedMotion ? 1 : 0.98 }}
            transition={reducedMotion ? { duration: 0 } : MOTION_POPOVER}
            className={clsx(
              'absolute z-50 mt-2 min-w-[180px] rounded-xl p-1.5 shadow-elevation-2',
              align === 'end' ? 'right-0' : 'left-0',
            )}
            style={{ background: tokens.surfaceElevated, border: `1px solid ${tokens.border}` }}
          >
            {items.map((item, i) => (
              <button
                key={i}
                ref={(el) => { itemRefs.current[i] = el }}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={() => {
                  item.onSelect()
                  setOpen(false)
                  triggerRef.current?.focus()
                }}
                className="flex w-full items-center rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors disabled:opacity-40 disabled:pointer-events-none hover:brightness-125 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                style={{ color: item.tone === 'danger' ? tokens.danger : tokens.textPrimary }}
              >
                {item.label}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

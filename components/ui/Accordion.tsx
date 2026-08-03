'use client'

import { createContext, useContext, useId, useState } from 'react'
import type { ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import clsx from 'clsx'
import { ChevronDown } from 'lucide-react'
import { MOTION_STANDARD } from '@/lib/motion'
import { resolveBrandTokens, type BrandContext } from '@/lib/design/theme'

// Vytal OS Phase 0 — the one shared Accordion, following the compound-
// export pattern Tabs.tsx established (named sub-component exports plus a
// default export for the root). Each AccordionItem owns its own open/closed
// state independently (no single-open-at-a-time coordination) — the
// simplest behavior that covers every known use case; a controlled/
// single-open variant can be layered on later without breaking this API.
// `context` is set once on the root and threaded to Trigger/Content via
// React context, matching how every other shared primitive resolves its
// palette but without forcing every Trigger/Content pair to repeat the prop.

const AccordionContext = createContext<BrandContext>('individual')

interface AccordionProps {
  context?: BrandContext
  className?: string
  children: ReactNode
}

export function Accordion({ context = 'individual', className, children }: AccordionProps) {
  return (
    <AccordionContext.Provider value={context}>
      <div className={clsx('flex flex-col gap-2', className)}>{children}</div>
    </AccordionContext.Provider>
  )
}

interface ItemContextValue {
  open: boolean
  toggle: () => void
  triggerId: string
  contentId: string
}
const ItemContext = createContext<ItemContextValue | null>(null)

function useItemContext(component: string) {
  const ctx = useContext(ItemContext)
  if (!ctx) throw new Error(`${component} must be rendered inside an AccordionItem`)
  return ctx
}

interface AccordionItemProps {
  defaultOpen?: boolean
  className?: string
  children: ReactNode
}

export function AccordionItem({ defaultOpen = false, className, children }: AccordionItemProps) {
  const [open, setOpen] = useState(defaultOpen)
  const id = useId()
  const value: ItemContextValue = {
    open,
    toggle: () => setOpen((v) => !v),
    triggerId: `${id}-trigger`,
    contentId: `${id}-content`,
  }
  return (
    <ItemContext.Provider value={value}>
      <div className={className}>{children}</div>
    </ItemContext.Provider>
  )
}

interface AccordionTriggerProps {
  children: ReactNode
  className?: string
}

export function AccordionTrigger({ children, className }: AccordionTriggerProps) {
  const tokens = resolveBrandTokens(useContext(AccordionContext))
  const { open, toggle, triggerId, contentId } = useItemContext('AccordionTrigger')
  return (
    <button
      type="button"
      id={triggerId}
      aria-expanded={open}
      aria-controls={contentId}
      onClick={toggle}
      className={clsx(
        'flex w-full items-center justify-between gap-3 rounded-lg px-3.5 py-3 text-left text-sm font-semibold transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40',
        className,
      )}
      style={{ color: tokens.textPrimary }}
    >
      {children}
      <ChevronDown
        size={18}
        aria-hidden="true"
        className={clsx('shrink-0 transition-transform motion-reduce:transition-none', open && 'rotate-180')}
        style={{ color: tokens.textSecondary }}
      />
    </button>
  )
}

interface AccordionContentProps {
  children: ReactNode
  className?: string
}

export function AccordionContent({ children, className }: AccordionContentProps) {
  const tokens = resolveBrandTokens(useContext(AccordionContext))
  const { open, triggerId, contentId } = useItemContext('AccordionContent')
  const reducedMotion = useReducedMotion()

  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          id={contentId}
          role="region"
          aria-labelledby={triggerId}
          initial={{ height: 0, opacity: reducedMotion ? 1 : 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: reducedMotion ? 1 : 0 }}
          transition={reducedMotion ? { duration: 0 } : MOTION_STANDARD}
          className="overflow-hidden"
        >
          <div className={clsx('px-3.5 pb-3 pt-1 text-sm', className)} style={{ color: tokens.textSecondary }}>
            {children}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export default Accordion

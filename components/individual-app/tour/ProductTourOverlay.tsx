'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { motion, useReducedMotion } from 'framer-motion'
import { INDIVIDUAL_COLORS } from '@/components/individual/palette'
import type { ProductTourStep } from '@/lib/individual/productTourSteps'

interface ProductTourOverlayProps {
  step: ProductTourStep
  stepIndex: number
  total: number
  onNext: () => void
  onBack: () => void
  onSkip: () => void
}

interface Rect { top: number; left: number; width: number; height: number }

const FIND_TIMEOUT_MS = 3000
const POLL_INTERVAL_MS = 100

// Phase 5 Part 10/12 — finds `step.selector` on the page (stable data-tour
// attributes, never a fragile pixel position), highlights it, and shows a
// tooltip with Next/Back/Skip and a progress indicator. If the target never
// appears (e.g. an empty state hid it, or a future layout change removes
// it), the step is skipped automatically after a short timeout rather than
// leaving the tour stuck — a broken selector must never block the app.
export default function ProductTourOverlay({ step, stepIndex, total, onNext, onBack, onSkip }: ProductTourOverlayProps) {
  const pathname = usePathname()
  const reduceMotion = useReducedMotion()
  const [rect, setRect] = useState<Rect | null>(null)
  const [notFound, setNotFound] = useState(false)

  useEffect(() => {
    setRect(null)
    setNotFound(false)
    if (pathname !== step.route) return // still navigating to this step's route

    let cancelled = false
    const startedAt = Date.now()

    const measure = (el: Element) => {
      const r = el.getBoundingClientRect()
      setRect({ top: r.top, left: r.left, width: r.width, height: r.height })
    }

    const poll = () => {
      if (cancelled) return
      const el = document.querySelector(step.selector)
      if (el) {
        el.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' })
        window.setTimeout(() => { if (!cancelled) measure(el) }, reduceMotion ? 0 : 300)
        return
      }
      if (Date.now() - startedAt > FIND_TIMEOUT_MS) {
        setNotFound(true)
        return
      }
      window.setTimeout(poll, POLL_INTERVAL_MS)
    }
    poll()

    const onViewportChange = () => {
      const el = document.querySelector(step.selector)
      if (el) measure(el)
    }
    window.addEventListener('resize', onViewportChange)
    window.addEventListener('scroll', onViewportChange, true)

    return () => {
      cancelled = true
      window.removeEventListener('resize', onViewportChange)
      window.removeEventListener('scroll', onViewportChange, true)
    }
  }, [step, pathname, reduceMotion])

  // Auto-advance past a step whose target never rendered, instead of leaving
  // the person stuck on an invisible highlight.
  useEffect(() => {
    if (notFound) onNext()
  }, [notFound, onNext])

  const pad = 8
  const highlightStyle = rect
    ? {
        top: rect.top - pad,
        left: rect.left - pad,
        width: rect.width + pad * 2,
        height: rect.height + pad * 2,
      }
    : null

  return (
    <div className="fixed inset-0 z-[100]" role="dialog" aria-modal="true" aria-label="Product walkthrough">
      {/* Backdrop with a cut-out around the highlighted element, via box-shadow spread. */}
      <div className="absolute inset-0" style={{ background: rect ? 'transparent' : 'rgba(0,0,0,0.6)' }}>
        {highlightStyle && (
          <motion.div
            className="absolute rounded-2xl pointer-events-none"
            animate={{ top: highlightStyle.top, left: highlightStyle.left, width: highlightStyle.width, height: highlightStyle.height }}
            transition={{ duration: reduceMotion ? 0 : 0.35 }}
            style={{
              boxShadow: '0 0 0 9999px rgba(0,0,0,0.65)',
              border: `2px solid ${INDIVIDUAL_COLORS.blue}`,
            }}
          />
        )}
      </div>

      {/* Tooltip card — fixed near the bottom on small screens (never depends on exact target position to remain reachable), anchored below/above the target on larger ones. */}
      <motion.div
        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="fixed left-1/2 -translate-x-1/2 bottom-6 sm:bottom-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl p-5"
        style={{
          background: INDIVIDUAL_COLORS.card,
          border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}`,
          ...(highlightStyle && highlightStyle.top > 220
            ? { top: Math.max(16, highlightStyle.top - 170) }
            : {}),
        }}
      >
        <div className="text-[11px] font-bold uppercase tracking-widest mb-2" style={{ color: INDIVIDUAL_COLORS.blue }}>
          Step {stepIndex + 1} of {total}
        </div>
        <h3 className="font-syne font-bold text-white text-lg mb-1.5">{step.title}</h3>
        <p className="text-white/60 text-sm leading-relaxed mb-5">{step.body}</p>

        <div className="w-full h-1 rounded-full mb-5 overflow-hidden" style={{ background: 'rgba(255,255,255,0.08)' }}>
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{ width: `${((stepIndex + 1) / total) * 100}%`, background: INDIVIDUAL_COLORS.gradient }}
          />
        </div>

        <div className="flex items-center justify-between gap-2">
          <button type="button" onClick={onSkip} className="text-xs text-white/40 hover:text-white/70 transition-colors">
            Skip tour
          </button>
          <div className="flex items-center gap-2">
            {stepIndex > 0 && (
              <button type="button" onClick={onBack} className="text-xs px-4 py-2 rounded-lg font-semibold" style={{ background: '#1a1a1a', color: 'rgba(255,255,255,0.7)' }}>
                Back
              </button>
            )}
            <button type="button" onClick={onNext} className="text-xs px-4 py-2 rounded-lg font-semibold text-black" style={{ background: INDIVIDUAL_COLORS.gradient }}>
              {stepIndex === total - 1 ? 'Finish' : 'Next'}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  )
}

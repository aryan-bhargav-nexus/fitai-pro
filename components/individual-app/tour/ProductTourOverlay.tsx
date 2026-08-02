'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { motion, useReducedMotion } from 'framer-motion'
import { resolveBrandTokens } from '@/lib/design/theme'
import type { ProductTourStep } from '@/lib/individual/productTourSteps'

const tokens = resolveBrandTokens('individual')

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
const VIEWPORT_MARGIN = 16
const TARGET_GAP = 12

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
  const [viewport, setViewport] = useState({ width: 0, height: 0 })
  const tooltipRef = useRef<HTMLDivElement>(null)
  const [tooltipHeight, setTooltipHeight] = useState(0)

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
      setViewport({ width: window.innerWidth, height: window.innerHeight })
      const el = document.querySelector(step.selector)
      if (el) measure(el)
    }
    onViewportChange()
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

  // Tracks the tooltip's actual rendered height (copy length varies per
  // step, and wraps differently at every viewport width) so the position
  // math below is never guessing at its own size.
  useLayoutEffect(() => {
    const el = tooltipRef.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => setTooltipHeight(entry.contentRect.height))
    ro.observe(el)
    return () => ro.disconnect()
  }, [step])

  const pad = 8
  const highlightStyle = rect
    ? {
        top: rect.top - pad,
        left: rect.left - pad,
        width: rect.width + pad * 2,
        height: rect.height + pad * 2,
      }
    : null

  // Root-cause fix (was: a Tailwind `bottom-6 sm:bottom-auto` class paired
  // with a conditionally-applied inline `top`). That combination could set
  // BOTH `top` and `bottom` on a `position: fixed` box at once — which forces
  // the browser to stretch the box to fill the span between them instead of
  // sizing to its content — or set NEITHER at `sm:` and up, which collapses
  // to an undefined static position at the top of the screen. Either way the
  // tooltip ended up detached from the target and could extend past the
  // visible viewport on narrow/short screens. This computes one explicit,
  // always-valid `top` instead: below the target if there's room, above it
  // otherwise, clamped so it can never leave the viewport regardless of
  // breakpoint, orientation, or whether the target has been located yet.
  const viewportHeight = viewport.height || (typeof window !== 'undefined' ? window.innerHeight : 800)
  const effectiveTooltipHeight = tooltipHeight || 220 // best-effort before first measurement
  let top: number
  if (rect) {
    const spaceBelow = viewportHeight - (rect.top + rect.height + pad)
    const spaceAbove = rect.top - pad
    if (spaceBelow >= effectiveTooltipHeight + TARGET_GAP + VIEWPORT_MARGIN) {
      top = rect.top + rect.height + pad + TARGET_GAP
    } else if (spaceAbove >= effectiveTooltipHeight + TARGET_GAP + VIEWPORT_MARGIN) {
      top = rect.top - pad - TARGET_GAP - effectiveTooltipHeight
    } else {
      // Not enough clearance on either side (e.g. a target taller than the
      // viewport) — anchor to whichever side has more room, then clamp below.
      top = spaceBelow > spaceAbove ? rect.top + rect.height + pad + TARGET_GAP : rect.top - pad - TARGET_GAP - effectiveTooltipHeight
    }
  } else {
    // Target not yet found/measured — keep the tooltip reachable near the
    // bottom rather than leaving it unpositioned.
    top = viewportHeight - effectiveTooltipHeight - VIEWPORT_MARGIN
  }
  top = Math.min(Math.max(top, VIEWPORT_MARGIN), Math.max(VIEWPORT_MARGIN, viewportHeight - effectiveTooltipHeight - VIEWPORT_MARGIN))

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
              border: `2px solid ${tokens.accent}`,
            }}
          />
        )}
      </div>

      {/* Tooltip card — explicit computed `top` only (see above), width
          always constrained below the viewport width, and a max-height +
          internal scroll as a last-resort safety net on very short screens. */}
      <motion.div
        ref={tooltipRef}
        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0, top }}
        transition={{ duration: reduceMotion ? 0 : 0.3 }}
        className="fixed left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl p-5"
        style={{
          background: tokens.surface,
          border: `1px solid ${tokens.border}`,
        }}
      >
        <div className="text-[11px] font-bold uppercase tracking-widest mb-2" style={{ color: tokens.accent }}>
          Step {stepIndex + 1} of {total}
        </div>
        <h3 className="font-syne font-bold text-lg mb-1.5" style={{ color: tokens.textPrimary }}>{step.title}</h3>
        <p className="text-sm leading-relaxed mb-5" style={{ color: tokens.textSecondary }}>{step.body}</p>

        <div className="w-full h-1 rounded-full mb-5 overflow-hidden" style={{ background: tokens.surfaceSubtle }}>
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{ width: `${((stepIndex + 1) / total) * 100}%`, background: tokens.accentGradient }}
          />
        </div>

        <div className="flex items-center justify-between gap-2">
          <button type="button" onClick={onSkip} className="text-xs transition-colors" style={{ color: tokens.textMuted }}>
            Skip tour
          </button>
          <div className="flex items-center gap-2">
            {stepIndex > 0 && (
              <button type="button" onClick={onBack} className="text-xs px-4 py-2 rounded-lg font-semibold" style={{ background: tokens.surfaceSubtle, color: tokens.textSecondary }}>
                Back
              </button>
            )}
            <button type="button" onClick={onNext} className="text-xs px-4 py-2 rounded-lg font-semibold text-black" style={{ background: tokens.accentGradient }}>
              {stepIndex === total - 1 ? 'Finish' : 'Next'}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  )
}

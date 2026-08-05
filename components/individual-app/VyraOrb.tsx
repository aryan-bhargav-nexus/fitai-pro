'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { resolveTokens, type ThemeContext } from '@/lib/design/memberTokens'
import type { VyraVisualState } from '@/lib/individual/vyra'

interface VyraOrbProps {
  state: VyraVisualState
  size?: number
  /** Phase 4B Part 17/18 — "shared visual language, different
   *  capabilities": Gym's VYRA entry points reuse this exact orb (blue→cyan
   *  gradient via the Gym token set) instead of a second, look-alike widget.
   *  Defaults to Individual's palette so every existing call site is
   *  visually unchanged. */
  context?: ThemeContext
}

// VYRA's V1 visual presence (Phase 4, Part 2) — deliberately abstract, not a
// human avatar or cartoon mascot: a "living intelligence" gradient orb.
// Lightweight on purpose (a single animated div, no WebGL/3D despite
// react-three-fiber being available elsewhere in this codebase) so it stays
// performant everywhere it's reused: Home, the assistant overlay,
// contextual entry points, and future check-in/insight surfaces.
const STATE_CONFIG: Record<VyraVisualState, { scale: number[]; opacity: number[]; duration: number; boxShadow: string }> = {
  idle: { scale: [1, 1.04, 1], opacity: [0.85, 1, 0.85], duration: 3.2, boxShadow: '0 0 24px rgba(59,130,246,0.25)' },
  listening: { scale: [1, 1.1, 1], opacity: [0.9, 1, 0.9], duration: 1.1, boxShadow: '0 0 32px rgba(16,185,129,0.35)' },
  thinking: { scale: [1, 1.08, 0.96, 1.08, 1], opacity: [0.8, 1, 0.8, 1, 0.8], duration: 1.6, boxShadow: '0 0 30px rgba(59,130,246,0.4)' },
  insight: { scale: [1, 1.15, 1], opacity: [0.9, 1, 0.9], duration: 0.9, boxShadow: '0 0 40px rgba(16,185,129,0.5)' },
  adaptation: { scale: [1, 1.06, 1], opacity: [0.85, 1, 0.85], duration: 2.2, boxShadow: '0 0 36px rgba(245,158,11,0.4)' },
  // Vytal OS §17 — 'teaching': a grounded explanation, calmer than the
  // adaptation (mutation-proposal) pulse since nothing is being changed.
  teaching: { scale: [1, 1.05, 1], opacity: [0.88, 1, 0.88], duration: 2.6, boxShadow: '0 0 28px rgba(59,130,246,0.35)' },
  // 'celebrating': warm, brief, distinctly more energetic — reserved for a
  // future Gamification-milestone trigger (not yet wired to any event).
  // Single blue accent (no cyan) per the brand kit's "cyan must be minimal" rule.
  celebrating: { scale: [1, 1.2, 1.05, 1.2, 1], opacity: [0.9, 1, 0.95, 1, 0.9], duration: 1.0, boxShadow: '0 0 44px rgba(59,130,246,0.55)' },
}

export default function VyraOrb({ state, size = 40, context = 'individual' }: VyraOrbProps) {
  const cfg = STATE_CONFIG[state]
  const tokens = resolveTokens(context)
  const reduceMotion = useReducedMotion()
  // Reduced motion: the state change itself is essential feedback (idle vs.
  // listening vs. thinking) so it isn't removed — only the continuous
  // scale-pulse loop is, in favor of a single settle into the state's look.
  return (
    <motion.div
      aria-hidden="true"
      animate={reduceMotion ? { scale: 1, opacity: cfg.opacity[cfg.opacity.length - 1], boxShadow: cfg.boxShadow } : { scale: cfg.scale, opacity: cfg.opacity }}
      transition={reduceMotion ? { duration: 0.2 } : { duration: cfg.duration, repeat: Infinity, ease: 'easeInOut' }}
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        background: tokens.accentGradient,
        boxShadow: cfg.boxShadow,
      }}
    />
  )
}

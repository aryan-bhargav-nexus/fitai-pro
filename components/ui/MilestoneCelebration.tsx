'use client'

import { motion, useReducedMotion } from 'framer-motion'
import VyraOrb from '@/components/individual-app/VyraOrb'
import { resolveBrandTokens, type BrandContext } from '@/lib/design/theme'

interface MilestoneCelebrationProps {
  title: string
  children: React.ReactNode
  context?: BrandContext
}

// Vytal OS §25 — "milestone success" (workout completed, streak threshold,
// badge earned): a distinctly warmer, more visual-weight treatment than a
// toast, additive to the screen it's on (never a blocking modal, never
// required to dismiss). Pairs with VyraOrb's `celebrating` state per §17 —
// the one place heavier accent/motion use is explicitly sanctioned (§3
// Principle 2). Reduced motion settles to a static warm state rather than
// removing the celebration outright, matching VyraOrb's own convention.
export default function MilestoneCelebration({ title, children, context = 'individual' }: MilestoneCelebrationProps) {
  const tokens = resolveBrandTokens(context)
  const reduceMotion = useReducedMotion()
  const orbContext = context === 'gym' ? 'gym' : 'individual'

  return (
    <motion.div
      role="status"
      initial={reduceMotion ? undefined : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduceMotion ? 0.2 : 0.35 }}
      className="rounded-2xl p-5 flex items-center gap-4"
      style={{
        background: `${tokens.accent}14`,
        border: `1px solid ${tokens.accent}40`,
        boxShadow: `0 0 32px ${tokens.accent}26`,
      }}
    >
      <VyraOrb state="celebrating" size={40} context={orbContext} />
      <div>
        <div className="font-syne font-bold text-sm mb-0.5" style={{ color: tokens.textPrimary }}>{title}</div>
        <div className="text-sm leading-relaxed" style={{ color: tokens.textSecondary }}>{children}</div>
      </div>
    </motion.div>
  )
}

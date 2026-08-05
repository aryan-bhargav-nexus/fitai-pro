'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { BrainCircuit, ScanLine, ShieldCheck } from 'lucide-react'

// Website Phase 2A (Homepage) — the brief calls for a "Trusted By / Social
// Proof" beat directly under the Hero. Vytal has no approved customer
// logos, member counts or testimonials to show (TrustSection already
// established this deliberately — "no logo wall... no fake customer
// evidence"), so inventing numbers here would break that same rule one
// section earlier. This strip does the same narrative job — a fast beat of
// credibility before the Problem section — using three things that are
// concretely, checkably true about the product itself instead.
const MARKERS = [
  { icon: ScanLine, label: 'Real body-composition intelligence', detail: 'from actual InBody/BCA report data' },
  { icon: BrainCircuit, label: 'Real AI-generated plans', detail: 'training and nutrition, explained, not templated' },
  { icon: ShieldCheck, label: 'Human-approved, always', detail: 'nothing reaches a member without your team' },
]

export default function CredibilityStrip() {
  const reduceMotion = useReducedMotion()
  const reveal = (delay: number) => reduceMotion
    ? { initial: { opacity: 0 }, whileInView: { opacity: 1 }, viewport: { once: true, margin: '-60px' } as const, transition: { duration: 0.3 } }
    : { initial: { opacity: 0, y: 10 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-60px' } as const, transition: { duration: 0.5, delay } }

  return (
    <section className="relative isolate w-full py-10 md:py-12 px-4 sm:px-6 bg-background border-y border-border">
      <div className="max-w-5xl mx-auto grid grid-cols-1 sm:grid-cols-3 gap-8 sm:gap-6">
        {MARKERS.map((m, i) => (
          <motion.div key={m.label} {...reveal(i * 0.08)} className="flex items-start gap-3 text-center sm:text-left sm:flex-col sm:items-start justify-center sm:justify-start">
            <m.icon size={18} strokeWidth={1.5} className="text-white/40 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <div>
              <div className="text-white/80 text-sm font-semibold leading-snug">{m.label}</div>
              <div className="text-white/35 text-xs leading-snug mt-0.5">{m.detail}</div>
            </div>
          </motion.div>
        ))}
      </div>
    </section>
  )
}

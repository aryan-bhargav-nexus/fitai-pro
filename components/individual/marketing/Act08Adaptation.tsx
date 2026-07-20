'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { INDIVIDUAL_COLORS } from '../palette'

const STEPS = [
  { label: 'Check in', description: 'Short, adaptive check-ins — a question or two, not a survey.' },
  { label: 'Notice patterns', description: 'Vytal watches for real signals over time, like consistently poor recovery.' },
  { label: 'Propose, don’t assume', description: 'When something’s worth adjusting, you get a clear proposal — what, why, what stays the same.' },
  { label: 'You decide', description: 'Nothing changes until you confirm. Your plan keeps evolving, on your terms.' },
]

// Act 8 — Continuous Adaptation loop. Describes the real Phase 4 loop:
// checkinEligibility.ts (adaptive cadence) -> checkinPatterns.ts (pattern
// detection, e.g. detectRecoveryAdaptationTrigger) -> a proposal surfaced
// via AdaptationProposalBanner -> confirmed through the same controlled
// mutation path as every other VYRA change.
export default function Act08Adaptation() {
  const reduceMotion = useReducedMotion()

  return (
    <section id="how-it-works" className="w-full py-24 px-4 sm:px-6 scroll-mt-20">
      <div className="max-w-4xl mx-auto">
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.5 }}
          className="text-center mb-16"
        >
          <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: INDIVIDUAL_COLORS.blue }}>
            Continuous adaptation
          </div>
          <h2 className="font-syne font-black text-3xl sm:text-4xl text-white">
            Your plan keeps learning, one confirmed change at a time.
          </h2>
        </motion.div>

        <div className="relative flex flex-col sm:flex-row sm:items-start sm:justify-between gap-10 sm:gap-4">
          <div
            aria-hidden="true"
            className="hidden sm:block absolute top-4 left-0 right-0 h-px"
            style={{ background: 'linear-gradient(90deg, rgba(59,130,246,0.35), rgba(16,185,129,0.35))' }}
          />
          <div
            aria-hidden="true"
            className="sm:hidden absolute top-0 bottom-0 left-4 w-px"
            style={{ background: 'linear-gradient(180deg, rgba(59,130,246,0.35), rgba(16,185,129,0.35))' }}
          />

          {STEPS.map((step, i) => (
            <motion.div
              key={step.label}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.5, delay: reduceMotion ? 0 : i * 0.12 }}
              className="relative flex sm:flex-col items-start gap-4 sm:gap-5 sm:flex-1"
            >
              <div
                className="relative z-10 w-9 h-9 shrink-0 rounded-full flex items-center justify-center text-xs font-bold text-black"
                style={{ background: INDIVIDUAL_COLORS.gradient }}
              >
                {i + 1}
              </div>
              <div className="sm:pr-4">
                <h3 className="font-syne font-bold text-white text-base mb-1.5">{step.label}</h3>
                <p className="text-white/45 text-sm leading-relaxed max-w-[220px]">{step.description}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}

'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { TRAINER_COLORS, glassCard } from './palette'

// Phase 6.5 Section 9 — BCA Intelligence, in the Trainer context. No claim
// that a trainer needs to own a scanning machine, no medical claims.
export default function TrainerBca() {
  const reduceMotion = useReducedMotion()

  return (
    <section className="w-full py-24 sm:py-28 lg:py-32 px-4 sm:px-6">
      <div className="max-w-4xl mx-auto grid sm:grid-cols-[1fr_1.3fr] gap-10 items-center">
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.5 }}
          className="rounded-3xl p-8 text-center"
          style={glassCard}
        >
          <div className="text-5xl mb-2">📊</div>
          <div className="text-xs text-white/35 uppercase tracking-widest">Body composition analysis</div>
        </motion.div>

        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.5, delay: 0.05 }}
        >
          <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: TRAINER_COLORS.accent }}>
            BCA intelligence
          </div>
          <h2 className="font-syne font-black text-3xl sm:text-4xl text-white mb-4">
            Body composition tells you more than the scale.
          </h2>
          <p className="text-white/50 text-sm sm:text-base leading-relaxed mb-4">
            If a client already has a body composition (InBody-style) report — from any scan they&rsquo;ve
            had done — add it to Vytal and it factors into their assessment and progress view. You don&rsquo;t
            need to own a scanning machine; you just need the report.
          </p>
          <p className="text-white/30 text-xs leading-relaxed">
            This is analysis and interpretation support, not a medical or diagnostic service — it helps
            you understand a client&rsquo;s trend beyond body weight alone.
          </p>
        </motion.div>
      </div>
    </section>
  )
}

'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { INDIVIDUAL_COLORS, glassCard } from '../palette'

// Act 7 — Optional BCA. Body composition analysis is genuinely optional
// (Phase 2 Part 4/5) — this section is careful never to imply it's required
// to use the product.
export default function Act07Bca() {
  const reduceMotion = useReducedMotion()

  return (
    <section className="w-full py-24 sm:py-32 px-4 sm:px-6">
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
          <div className="text-xs text-white/35 uppercase tracking-widest">Body composition scan</div>
        </motion.div>

        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.5, delay: 0.05 }}
        >
          <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: INDIVIDUAL_COLORS.emerald }}>
            Optional, not required
          </div>
          <h2 className="font-syne font-black text-3xl sm:text-4xl text-white mb-4">
            Have a body composition report? It makes Vytal sharper.
          </h2>
          <p className="text-white/50 text-sm sm:text-base leading-relaxed mb-4">
            Upload a body composition (InBody-style) report and Vytal factors your body fat and muscle
            mass into your plan and progress view. You can start, and keep training, without one — it's
            entirely optional, on your schedule.
          </p>
          <p className="text-white/30 text-xs leading-relaxed">
            Monthly scan allowance depends on your plan.
          </p>
        </motion.div>
      </div>
    </section>
  )
}

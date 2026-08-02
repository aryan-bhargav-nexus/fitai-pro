'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { TRAINER_COLORS, glassCard } from './palette'

// Phase 6.5 Section 6 — AI does not replace the trainer. The core
// positioning constraint for this whole page: Vytal is an intelligence
// layer, never a replacement for the coach's judgment or relationship.
export default function TrainerNotReplace() {
  const reduceMotion = useReducedMotion()

  return (
    <section className="w-full py-24 sm:py-28 lg:py-32 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto text-center">
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.5 }}
        >
          <div className="text-xs font-bold uppercase tracking-widest mb-4" style={{ color: TRAINER_COLORS.textFaint }}>
            An important distinction
          </div>
          <h2 className="font-syne font-black text-3xl sm:text-4xl md:text-5xl text-white leading-[1.15] mb-6">
            AI shouldn&rsquo;t replace the coach.<br />It should make the coach better.
          </h2>
          <p className="text-white/50 text-base leading-relaxed max-w-lg mx-auto mb-10">
            Generic AI gives generic answers. Vytal is built to work with structured context about your
            specific clients — but the judgment, the accountability, and the coaching relationship stay
            entirely yours.
          </p>
        </motion.div>

        <div className="grid sm:grid-cols-2 gap-5 text-left max-w-2xl mx-auto">
          <motion.div
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.5 }}
            className="rounded-2xl p-6"
            style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}
          >
            <div className="text-white/35 text-xs uppercase tracking-widest mb-3">You remain</div>
            <ul className="space-y-2 text-white/70 text-sm">
              <li>The coach</li>
              <li>The decision-maker</li>
              <li>The human relationship</li>
              <li>Responsible for your coaching service</li>
            </ul>
          </motion.div>
          <motion.div
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="rounded-2xl p-6"
            style={glassCard}
          >
            <div className="text-xs uppercase tracking-widest mb-3" style={{ color: TRAINER_COLORS.accent }}>Vytal provides</div>
            <ul className="space-y-2 text-white/70 text-sm">
              <li>Intelligence</li>
              <li>Personalization infrastructure</li>
              <li>Plan assistance</li>
              <li>Client organization and progress visibility</li>
            </ul>
          </motion.div>
        </div>
      </div>
    </section>
  )
}

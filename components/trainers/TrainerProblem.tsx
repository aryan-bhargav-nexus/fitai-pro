'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { TRAINER_COLORS, glassCard } from './palette'

const PRESSURES = [
  'More individual plans to write and rewrite',
  'More nutrition requirements to track per client',
  'More progress data scattered across notes and spreadsheets',
  'More body-composition context to remember, per person',
  'More adjustments, every week, for every client',
]

// Phase 6.5 Section 2 — The Trainer Problem. Positions the real operational
// pressure of scaling coaching, without attacking human trainers.
export default function TrainerProblem() {
  const reduceMotion = useReducedMotion()

  return (
    <section className="w-full py-24 sm:py-28 lg:py-32 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto text-center mb-12">
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.5 }}
          className="text-xs font-bold uppercase tracking-widest mb-4"
          style={{ color: TRAINER_COLORS.textFaint }}
        >
          Coaching doesn&rsquo;t scale by itself
        </motion.div>
        <motion.h2
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.55, delay: 0.05 }}
          className="font-syne font-black text-3xl sm:text-4xl md:text-5xl text-white leading-[1.1]"
        >
          Your attention doesn&rsquo;t scale infinitely. Your roster does.
        </motion.h2>
      </div>

      <div className="grid sm:grid-cols-2 gap-3 max-w-2xl mx-auto">
        {PRESSURES.map((p, i) => (
          <motion.div
            key={p}
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.45, delay: reduceMotion ? 0 : i * 0.06 }}
            className="rounded-2xl p-4"
            style={glassCard}
          >
            <p className="text-white/55 text-sm leading-relaxed">{p}</p>
          </motion.div>
        ))}
      </div>

      <p className="text-white/30 text-sm text-center max-w-lg mx-auto mt-10 leading-relaxed">
        The goal isn&rsquo;t to template your coaching. It&rsquo;s to help you manage the complexity
        that comes with growing a real client roster — without your personal attention becoming the bottleneck.
      </p>
    </section>
  )
}

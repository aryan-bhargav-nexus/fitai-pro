'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { INDIVIDUAL_COLORS } from '../palette'

const PROBLEMS = [
  'A template plan that never changes, no matter how you actually respond to it.',
  'Logging everything, understood by nothing.',
  'One-size-fits-all macros that ignore your allergies, your equipment, your schedule.',
  'No one to ask "why" — just a plan, dropped on you once.',
]

// Act 1 — Problem. Sets up the gap Vytal Individual exists to close, before
// the product is even named (Act 2). Deliberately app-agnostic — this isn't
// a comparison to any named competitor.
export default function Act01Problem() {
  const reduceMotion = useReducedMotion()

  return (
    <section className="relative w-full pt-32 pb-24 sm:pb-32 px-4 sm:px-6 overflow-hidden">
      <div className="max-w-3xl mx-auto text-center">
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.5 }}
          className="text-xs font-bold uppercase tracking-widest mb-4"
          style={{ color: INDIVIDUAL_COLORS.textFaint }}
        >
          Most fitness apps stop at the plan
        </motion.div>
        <motion.h2
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.55, delay: 0.05 }}
          className="font-syne font-black text-3xl sm:text-4xl md:text-5xl text-white leading-[1.1] mb-10"
        >
          You&rsquo;ve done the work. Your plan hasn&rsquo;t kept up.
        </motion.h2>

        <div className="grid sm:grid-cols-2 gap-3 text-left max-w-2xl mx-auto">
          {PROBLEMS.map((p, i) => (
            <motion.div
              key={p}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.45, delay: reduceMotion ? 0 : i * 0.08 }}
              className="flex items-start gap-3 rounded-2xl px-4 py-3.5"
              style={{ background: 'rgb(var(--color-fg) / 0.02)', border: '1px solid rgb(var(--color-fg) / 0.06)' }}
            >
              <span className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 bg-white/25" />
              <span className="text-white/50 text-sm leading-relaxed">{p}</span>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}

'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { INDIVIDUAL_COLORS, glassCard } from '../palette'

const POINTS = [
  { title: 'Targets that match your goal', desc: 'Daily calorie and macro targets calculated for your goal, not a flat one-size number.' },
  { title: 'Allergens checked, every time', desc: 'Anything you report is screened out automatically — before a meal or a swap ever reaches you.' },
  { title: '"No non-veg on Mondays" — remembered', desc: 'Tell VYRA a recurring rule once. It updates every conflicting meal on that day, immediately, and keeps applying it going forward.' },
  { title: 'Swap a whole meal, not just one item', desc: 'Don’t like a meal? Ask for a full replacement, matched on calories and macros, not just a single ingredient change.' },
]

// Act 5 — Nutrition Intelligence. Grounded in Phase 3 (targets, meal plans,
// planSchema.ts) and Phase 4/4-Finalization (findAllergenViolations,
// recurring dietary constraints applied immediately to the active plan,
// REPLACE_MEAL whole-meal swaps).
export default function Act05Nutrition() {
  const reduceMotion = useReducedMotion()

  return (
    <section className="w-full py-24 sm:py-32 px-4 sm:px-6">
      <div className="max-w-5xl mx-auto">
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.5 }}
          className="text-center mb-14"
        >
          <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: INDIVIDUAL_COLORS.emerald }}>
            Nutrition Intelligence
          </div>
          <h2 className="font-syne font-black text-3xl sm:text-4xl text-white max-w-xl mx-auto">
            Nutrition guidance that actually listens.
          </h2>
        </motion.div>

        <div className="grid sm:grid-cols-2 gap-5">
          {POINTS.map((p, i) => (
            <motion.div
              key={p.title}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.5, delay: reduceMotion ? 0 : i * 0.08 }}
              className="rounded-3xl p-7"
              style={glassCard}
            >
              <h3 className="font-syne font-bold text-lg text-white mb-2">{p.title}</h3>
              <p className="text-white/50 text-sm leading-relaxed">{p.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}

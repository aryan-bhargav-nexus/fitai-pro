'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { INDIVIDUAL_COLORS, glassCard } from '../palette'

const POINTS = [
  { title: 'Real intake, not a form', desc: 'Goals, training history, equipment access, injuries and dietary needs — captured once, and actually used.' },
  { title: 'Safety comes first', desc: 'Allergens and reported constraints are checked automatically before anything is ever recommended.' },
  { title: 'It remembers', desc: 'Preferences you tell VYRA — "no non-veg on Mondays," "I hate burpees" — are saved and respected going forward, not just for one session.' },
]

// Act 3 — Personal Intelligence. The onboarding/profile layer (Phase 2) plus
// durable preference memory (Phase 4) — the foundation everything else in
// this page builds on.
export default function Act03PersonalIntelligence() {
  const reduceMotion = useReducedMotion()

  return (
    <section id="product" className="w-full py-24 sm:py-32 px-4 sm:px-6 scroll-mt-20">
      <div className="max-w-5xl mx-auto">
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.5 }}
          className="text-center mb-14"
        >
          <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: INDIVIDUAL_COLORS.emerald }}>
            Personal Intelligence
          </div>
          <h2 className="font-syne font-black text-3xl sm:text-4xl text-white max-w-xl mx-auto">
            It starts by actually understanding you.
          </h2>
        </motion.div>

        <div className="grid sm:grid-cols-3 gap-5">
          {POINTS.map((p, i) => (
            <motion.div
              key={p.title}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.5, delay: reduceMotion ? 0 : i * 0.08 }}
              className="rounded-3xl p-6 sm:p-7"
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

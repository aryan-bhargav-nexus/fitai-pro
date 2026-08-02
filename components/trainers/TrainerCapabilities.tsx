'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { TRAINER_COLORS, glassCard } from './palette'

const CAPABILITIES = [
  { title: 'Client Intelligence', desc: 'Every client’s goals, history, equipment and constraints organized in one place — not scattered across notes, spreadsheets and memory.' },
  { title: 'Training', desc: 'Personalized training plans built around each client’s own goals, experience and available equipment.' },
  { title: 'Nutrition', desc: 'Personalized nutrition guidance generated alongside each client’s training plan, matched to their stated goal and dietary preferences.' },
  { title: 'Body Composition', desc: 'Add a client’s body composition (BCA) report and Vytal factors it into their assessment and progress view.' },
  { title: 'Progress', desc: 'A clear view of how each client’s body composition is trending over time, not just a single snapshot.' },
  { title: 'Trainer Intelligence', desc: 'A feed that surfaces which clients may need your attention, and why — grounded in real signals, not a generic checklist.' },
]

// Phase 6.5 Section 3 — What Vytal Does. Every line here maps to a real,
// shipped capability confirmed against the actual codebase (see Phase 6.5
// report Section 1): the generic (non-Individual, non-VYRA) plan-generation
// pipeline in app/api/generate-plans/route.ts, the shared BCA/InBody
// extraction pipeline, ProgressTab, and the gym_id-scoped IntelligenceFeed
// component that a Trainer-audience account's dashboard also renders.
// Nothing here claims VYRA, Split A/B Training Intelligence, or any
// Individual-exclusive capability — those are not available to Trainer
// accounts today.
export default function TrainerCapabilities() {
  const reduceMotion = useReducedMotion()

  return (
    <section className="w-full py-24 sm:py-28 lg:py-32 px-4 sm:px-6">
      <div className="max-w-5xl mx-auto">
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.5 }}
          className="text-center mb-14"
        >
          <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: TRAINER_COLORS.accent }}>
            What Vytal does
          </div>
          <h2 className="font-syne font-black text-3xl sm:text-4xl text-white max-w-xl mx-auto">
            An intelligence layer for your whole roster.
          </h2>
        </motion.div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {CAPABILITIES.map((c, i) => (
            <motion.div
              key={c.title}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.5, delay: reduceMotion ? 0 : i * 0.06 }}
              className="rounded-3xl p-6"
              style={glassCard}
            >
              <h3 className="font-syne font-bold text-lg text-white mb-2">{c.title}</h3>
              <p className="text-white/50 text-sm leading-relaxed">{c.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}

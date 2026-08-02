'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { TRAINER_COLORS, glassCard } from './palette'

const WITHOUT = ['Manual client context, held in your own head or notes', 'Repeated plan creation from scratch for every client', 'Scattered progress data across tools', 'More admin as your roster grows', 'Harder to personalize at scale']
const WITH = ['Structured client intelligence in one place', 'Personalized plans for every client, generated in minutes', 'Centralized progress context', 'Body-composition intelligence where you have the data', 'More of your time back for actual coaching']

// Phase 6.5 Section 8 — Before vs With Vytal. No exaggerated time-saving
// claims (no fabricated "save 10 hours/week" figure — nothing in this
// codebase measures that) — the comparison stays qualitative and honest.
export default function TrainerComparison() {
  const reduceMotion = useReducedMotion()

  return (
    <section className="w-full py-24 sm:py-28 lg:py-32 px-4 sm:px-6">
      <div className="max-w-4xl mx-auto">
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.5 }}
          className="text-center mb-14"
        >
          <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: TRAINER_COLORS.accent }}>
            The difference
          </div>
          <h2 className="font-syne font-black text-3xl sm:text-4xl text-white">Coaching more clients, without it feeling generic.</h2>
        </motion.div>

        <div className="grid sm:grid-cols-2 gap-5">
          <motion.div
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.5 }}
            className="rounded-3xl p-7"
            style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}
          >
            <div className="text-white/35 text-xs uppercase tracking-widest mb-4">Without Vytal</div>
            <ul className="space-y-3">
              {WITHOUT.map(item => (
                <li key={item} className="flex items-start gap-2.5 text-white/45 text-sm leading-relaxed">
                  <span className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 bg-white/25" />
                  {item}
                </li>
              ))}
            </ul>
          </motion.div>
          <motion.div
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="rounded-3xl p-7"
            style={glassCard}
          >
            <div className="text-xs uppercase tracking-widest mb-4" style={{ color: TRAINER_COLORS.accent }}>With Vytal</div>
            <ul className="space-y-3">
              {WITH.map(item => (
                <li key={item} className="flex items-start gap-2.5 text-white/75 text-sm leading-relaxed">
                  <span className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0" style={{ background: TRAINER_COLORS.accent }} />
                  {item}
                </li>
              ))}
            </ul>
          </motion.div>
        </div>
      </div>
    </section>
  )
}

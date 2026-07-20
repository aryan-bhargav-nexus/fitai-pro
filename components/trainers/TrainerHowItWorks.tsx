'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { TRAINER_COLORS } from './palette'

const STEPS = [
  { label: 'Add your client', desc: 'Bring a client into your Vytal workspace in a couple of minutes.' },
  { label: 'Build their profile', desc: 'Capture their goals, preferences, constraints and any available body-composition data.' },
  { label: 'Let Vytal build the intelligence layer', desc: 'Vytal organizes their context and generates a personalized training and nutrition starting point.' },
  { label: 'You stay in control', desc: 'You review, adjust and use what Vytal generates — it supports your coaching, it doesn’t replace your judgment.' },
]

// Phase 6.5 Section 4 — How It Works.
export default function TrainerHowItWorks() {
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
          <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: TRAINER_COLORS.accent }}>
            How it works
          </div>
          <h2 className="font-syne font-black text-3xl sm:text-4xl text-white">From client to intelligence layer.</h2>
        </motion.div>

        <div className="relative flex flex-col sm:flex-row sm:items-start sm:justify-between gap-10 sm:gap-4">
          <div aria-hidden="true" className="hidden sm:block absolute top-4 left-0 right-0 h-px" style={{ background: `linear-gradient(90deg, ${TRAINER_COLORS.accent}55, transparent)` }} />
          <div aria-hidden="true" className="sm:hidden absolute top-0 bottom-0 left-4 w-px" style={{ background: `linear-gradient(180deg, ${TRAINER_COLORS.accent}55, transparent)` }} />

          {STEPS.map((step, i) => (
            <motion.div
              key={step.label}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.5, delay: reduceMotion ? 0 : i * 0.12 }}
              className="relative flex sm:flex-col items-start gap-4 sm:gap-5 sm:flex-1"
            >
              <div className="relative z-10 w-9 h-9 shrink-0 rounded-full flex items-center justify-center text-xs font-bold text-black" style={{ background: TRAINER_COLORS.gradient }}>
                {i + 1}
              </div>
              <div className="sm:pr-4">
                <h3 className="font-syne font-bold text-white text-base mb-1.5">{step.label}</h3>
                <p className="text-white/45 text-sm leading-relaxed max-w-[220px]">{step.desc}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}

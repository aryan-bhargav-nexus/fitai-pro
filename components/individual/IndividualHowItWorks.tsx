'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { INDIVIDUAL_COLORS } from './palette'

const STEPS = [
  { label: 'Assessment', description: 'A short intake into your goals, history and starting point.' },
  { label: 'Understand You', description: 'Vytal builds a real picture of where you are, not a generic template.' },
  { label: 'Continuous Intelligence', description: 'Your data keeps shaping the picture as you train, recover and progress.' },
  { label: 'Daily Guidance', description: 'What to do today, grounded in what Vytal has learned so far.' },
]

export default function IndividualHowItWorks() {
  const reduceMotion = useReducedMotion()

  return (
    <section className="w-full py-24 px-4 sm:px-6">
      <div className="max-w-4xl mx-auto">
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.5 }}
          className="text-center mb-16"
        >
          <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: INDIVIDUAL_COLORS.emerald }}>
            How it works
          </div>
          <h2 className="font-syne font-black text-3xl sm:text-4xl text-white">
            From assessment to daily guidance.
          </h2>
        </motion.div>

        <div className="relative flex flex-col sm:flex-row sm:items-start sm:justify-between gap-10 sm:gap-4">
          <div
            aria-hidden="true"
            className="hidden sm:block absolute top-4 left-0 right-0 h-px"
            style={{ background: 'linear-gradient(90deg, rgba(59,130,246,0.35), rgba(16,185,129,0.35))' }}
          />
          <div
            aria-hidden="true"
            className="sm:hidden absolute top-0 bottom-0 left-4 w-px"
            style={{ background: 'linear-gradient(180deg, rgba(59,130,246,0.35), rgba(16,185,129,0.35))' }}
          />

          {STEPS.map((step, i) => (
            <motion.div
              key={step.label}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.5, delay: reduceMotion ? 0 : i * 0.12 }}
              className="relative flex sm:flex-col items-start sm:items-start gap-4 sm:gap-5 sm:flex-1 pl-0"
            >
              <div
                className="relative z-10 w-9 h-9 shrink-0 rounded-full flex items-center justify-center text-xs font-bold text-black"
                style={{ background: INDIVIDUAL_COLORS.gradient }}
              >
                {i + 1}
              </div>
              <div className="sm:pr-4">
                <h3 className="font-syne font-bold text-white text-base mb-1.5">{step.label}</h3>
                <p className="text-white/45 text-sm leading-relaxed max-w-[220px]">{step.description}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}

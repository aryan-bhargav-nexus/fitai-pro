'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { TRAINER_COLORS, glassCard } from './palette'

const THEMES = [
  { title: 'Who needs attention', desc: 'A feed built around your own client roster — surfacing who may need a check-in, and why.' },
  { title: 'Relevant client context', desc: 'The context behind a signal, not just an alert — so you can decide what it actually means.' },
  { title: 'Progress visibility', desc: 'Body-composition and plan trends across your whole roster, not just one client at a time.' },
]

// Phase 6.5 Section 5 — Trainer Intelligence, its own premium section. This
// is the same gym_id-scoped Intelligence Feed (components/gym/IntelligenceFeed.tsx)
// a Trainer-audience account's dashboard already renders — confirmed real,
// not implying autonomous client management anywhere in this copy.
export default function TrainerIntelligenceSection() {
  const reduceMotion = useReducedMotion()

  return (
    <section className="relative w-full py-28 lg:py-36 px-4 sm:px-6 overflow-hidden">
      <div aria-hidden="true" className="absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2 w-[640px] h-[400px] max-w-full rounded-full -z-10" style={{ background: TRAINER_COLORS.accentSoft, filter: 'blur(140px)' }} />

      <div className="max-w-4xl mx-auto text-center">
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.5 }}
        >
          <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: TRAINER_COLORS.accent }}>
            Trainer Intelligence
          </div>
          <h2 className="font-syne font-black text-4xl sm:text-5xl text-white mb-5">
            An intelligence layer built around your roster.
          </h2>
          <p className="text-white/50 text-base leading-relaxed max-w-lg mx-auto mb-14">
            Not a dashboard you have to interpret from scratch. Trainer Intelligence surfaces useful,
            explainable information to help you decide where your attention matters most.
          </p>
        </motion.div>

        <div className="grid sm:grid-cols-3 gap-5 text-left">
          {THEMES.map((t, i) => (
            <motion.div
              key={t.title}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.5, delay: reduceMotion ? 0 : i * 0.08 }}
              className="rounded-3xl p-6"
              style={glassCard}
            >
              <h3 className="font-syne font-bold text-white text-base mb-2">{t.title}</h3>
              <p className="text-white/50 text-sm leading-relaxed">{t.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}

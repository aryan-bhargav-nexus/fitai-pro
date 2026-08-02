'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { TRAINER_COLORS, glassCard } from './palette'

const AUDIENCES = [
  { title: 'Independent personal trainers', desc: 'Running your own client roster, on your own terms.' },
  { title: 'Online coaches', desc: 'Wherever your actual coaching workflow fits a client roster managed in one place.' },
  { title: 'Small coaching businesses', desc: 'One trainer, a real client roster — not a multi-location operation.' },
]

// Phase 6.5 Section 10 — Who Vytal Is For. Explicitly not a Gym management
// platform — Gyms have their own commercial journey (Book a Demo only).
export default function TrainerWhoFor() {
  const reduceMotion = useReducedMotion()

  return (
    <section className="w-full py-24 sm:py-28 lg:py-32 px-4 sm:px-6">
      <div className="max-w-4xl mx-auto">
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.5 }}
          className="text-center mb-12"
        >
          <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: TRAINER_COLORS.accent }}>
            Who this is for
          </div>
          <h2 className="font-syne font-black text-3xl sm:text-4xl text-white">Built for the independent coach.</h2>
        </motion.div>

        <div className="grid sm:grid-cols-3 gap-5">
          {AUDIENCES.map((a, i) => (
            <motion.div
              key={a.title}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.5, delay: reduceMotion ? 0 : i * 0.08 }}
              className="rounded-2xl p-6 text-center"
              style={glassCard}
            >
              <h3 className="font-syne font-bold text-white text-base mb-2">{a.title}</h3>
              <p className="text-white/50 text-sm leading-relaxed">{a.desc}</p>
            </motion.div>
          ))}
        </div>

        <p className="text-white/25 text-xs text-center max-w-md mx-auto mt-8 leading-relaxed">
          Running a gym or multi-trainer facility? Vytal for Gyms is a separate, sales-led product —{' '}
          <a href="/gyms" className="underline hover:text-white/40">see Vytal for Gyms</a>.
        </p>
      </div>
    </section>
  )
}

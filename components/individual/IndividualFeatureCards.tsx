'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { INDIVIDUAL_COLORS, glassCard } from './palette'

const FEATURES = [
  {
    title: 'Continuous Intelligence',
    description: 'Vytal doesn’t generate a plan and walk away. It keeps learning from how you train, recover and respond — every day, not just at onboarding.',
    icon: (
      <path d="M3 12h4l2-7 4 14 2-7h6" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    ),
  },
  {
    title: 'Recovery Insights',
    description: 'Understand when to push and when to rest, based on real signals from your training history — not a generic rest-day template.',
    icon: (
      <path d="M12 21s-7.5-4.6-9.6-9.3C1 8 2.7 4.6 6 4c2-.4 3.7.6 6 3 2.3-2.4 4-3.4 6-3 3.3.6 5 4 3.6 7.7C19.5 16.4 12 21 12 21z" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    ),
  },
  {
    title: 'Adaptive Training',
    description: 'Your plan changes as you change. Workouts adjust automatically as your body responds, instead of staying static after week one.',
    icon: (
      <path d="M4 4v5h5M20 20v-5h-5M4.5 15a7.5 7.5 0 0013.9 3.5M19.5 9A7.5 7.5 0 005.6 5.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    ),
  },
  {
    title: 'Nutrition Guidance',
    description: 'Practical, personalised nutrition direction that adapts alongside your training — not a static macro sheet handed to you once.',
    icon: (
      <path d="M6 3v7a3 3 0 003 3v8M6 3v7M9 3v7M18 3c-2 1-3 3-3 6s1 3 3 4v8" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    ),
  },
]

export default function IndividualFeatureCards() {
  const reduceMotion = useReducedMotion()

  return (
    <section className="w-full py-24 px-4 sm:px-6">
      <div className="max-w-5xl mx-auto">
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.5 }}
          className="text-center mb-14"
        >
          <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: INDIVIDUAL_COLORS.emerald }}>
            What makes it different
          </div>
          <h2 className="font-syne font-black text-3xl sm:text-4xl text-white">
            Intelligence, not just a plan.
          </h2>
        </motion.div>

        <div className="grid sm:grid-cols-2 gap-5">
          {FEATURES.map((f, i) => (
            <motion.div
              key={f.title}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.5, delay: reduceMotion ? 0 : i * 0.08 }}
              className="rounded-3xl p-7 sm:p-8"
              style={glassCard}
            >
              <div
                className="w-11 h-11 rounded-2xl flex items-center justify-center mb-5"
                style={{ background: 'rgba(59,130,246,0.12)', color: INDIVIDUAL_COLORS.blue }}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none">{f.icon}</svg>
              </div>
              <h3 className="font-syne font-bold text-lg text-white mb-2">{f.title}</h3>
              <p className="text-white/50 text-sm leading-relaxed">{f.description}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}

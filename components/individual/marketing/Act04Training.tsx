'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { INDIVIDUAL_COLORS, glassCard } from '../palette'

const POINTS = [
  { title: 'Built around your equipment', desc: 'Home, gym or minimal setup — every exercise is chosen from what you actually have access to, not a generic gym-floor template.' },
  { title: 'Split A / Split B, in 4-week blocks', desc: 'A structured training block that rotates and progresses over four weeks, then moves you into the next one — not the same static session repeated forever.' },
  { title: 'Ask for a substitution, get one that fits', desc: 'Don’t have a piece of equipment, or want to avoid a movement? VYRA proposes a like-for-like replacement matched for the same muscle group and intent.' },
]

// Act 4 — Training Intelligence. Every claim here maps to Phase 3's actual
// implementation: exerciseLibrary.ts (equipment-aware selection), the
// Split A/B 4-week block architecture in splitLogic.ts, and exercise
// substitution via vyraMutations.ts + findSubstitute(). No claims about
// form/motion analysis, which is explicitly out of scope.
export default function Act04Training() {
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
          <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: INDIVIDUAL_COLORS.blue }}>
            Training Intelligence
          </div>
          <h2 className="font-syne font-black text-3xl sm:text-4xl text-white max-w-xl mx-auto">
            A plan that fits your equipment, not the other way around.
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
              <div className="w-9 h-9 rounded-xl flex items-center justify-center mb-4 text-xs font-bold text-black" style={{ background: INDIVIDUAL_COLORS.blue }}>
                {i + 1}
              </div>
              <h3 className="font-syne font-bold text-lg text-white mb-2">{p.title}</h3>
              <p className="text-white/50 text-sm leading-relaxed">{p.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}

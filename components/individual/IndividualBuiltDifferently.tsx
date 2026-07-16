'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { INDIVIDUAL_COLORS, glassCard } from './palette'

const TRADITIONAL = [
  'Logs sets, reps and meals',
  'Hands you a template plan',
  'Stays the same after week one',
]

const VYTAL = [
  'Learns from how you actually respond',
  'Builds a plan around your real starting point',
  'Keeps adapting as you change',
]

export default function IndividualBuiltDifferently() {
  const reduceMotion = useReducedMotion()

  return (
    <section className="w-full py-24 px-4 sm:px-6">
      <div className="max-w-4xl mx-auto">
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.5 }}
          className="text-center mb-14"
        >
          <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: INDIVIDUAL_COLORS.emerald }}>
            Built differently
          </div>
          <h2 className="font-syne font-black text-3xl sm:text-4xl text-white mb-5">
            Traditional fitness apps collect data.<br className="hidden sm:block" /> Vytal understands it.
          </h2>
          <p className="text-white/45 text-sm sm:text-base max-w-lg mx-auto leading-relaxed">
            Not a comparison to any one app — a difference in approach. Most tools store what you did.
            Vytal is built to notice what it means.
          </p>
        </motion.div>

        <div className="grid sm:grid-cols-2 gap-5">
          <motion.div
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.5 }}
            className="rounded-3xl p-7 sm:p-8"
            style={{ background: 'rgba(17,24,39,0.35)', border: '1px solid rgba(255,255,255,0.06)' }}
          >
            <div className="text-white/35 text-xs uppercase tracking-widest mb-4">Traditional apps</div>
            <ul className="space-y-3">
              {TRADITIONAL.map(item => (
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
            transition={{ duration: 0.5, delay: reduceMotion ? 0 : 0.08 }}
            className="rounded-3xl p-7 sm:p-8"
            style={glassCard}
          >
            <div className="text-xs uppercase tracking-widest mb-4" style={{ color: INDIVIDUAL_COLORS.emerald }}>Vytal Individual</div>
            <ul className="space-y-3">
              {VYTAL.map(item => (
                <li key={item} className="flex items-start gap-2.5 text-white/75 text-sm leading-relaxed">
                  <span className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0" style={{ background: INDIVIDUAL_COLORS.emerald }} />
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

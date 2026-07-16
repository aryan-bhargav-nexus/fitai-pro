'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { INDIVIDUAL_COLORS, glassCard } from './palette'

export default function IndividualPrivateBeta() {
  const reduceMotion = useReducedMotion()

  return (
    <section className="w-full py-24 px-4 sm:px-6">
      <motion.div
        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: 0.5 }}
        className="max-w-2xl mx-auto text-center rounded-3xl p-10 sm:p-12"
        style={glassCard}
      >
        <div
          className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full mb-6 text-[11px] font-bold uppercase tracking-widest"
          style={{ background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.25)', color: INDIVIDUAL_COLORS.emerald }}
        >
          Private Beta
        </div>
        <h2 className="font-syne font-black text-2xl sm:text-3xl text-white mb-5">
          We&rsquo;re building this alongside the platform gyms already trust.
        </h2>
        <p className="text-white/50 text-sm sm:text-base leading-relaxed max-w-lg mx-auto">
          Right now, we&rsquo;re focused on partnering with gyms. Vytal Individual is being developed
          alongside that platform, not instead of it. Join the waitlist and we&rsquo;ll share updates
          as it evolves — no release date to promise yet, just genuine progress.
        </p>
      </motion.div>
    </section>
  )
}

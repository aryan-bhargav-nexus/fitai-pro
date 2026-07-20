'use client'

import Link from 'next/link'
import { motion, useReducedMotion } from 'framer-motion'
import { TRAINER_COLORS, glassCard } from './palette'

export default function TrainerFinalCta() {
  const reduceMotion = useReducedMotion()

  return (
    <section className="w-full py-24 px-4 sm:px-6">
      <motion.div
        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: 0.5 }}
        className="max-w-2xl mx-auto text-center rounded-3xl p-10 sm:p-14"
        style={glassCard}
      >
        <h2 className="font-syne font-black text-3xl sm:text-4xl text-white mb-5">
          Coach more personally. Scale more intelligently.
        </h2>
        <p className="text-white/50 text-sm sm:text-base leading-relaxed max-w-md mx-auto mb-9">
          Set up your practice, add your first client, and see what an intelligence layer does for your coaching.
        </p>
        <Link
          href="/get-started?audience=trainer"
          className="inline-block px-9 py-4 rounded-full font-bold text-black text-base transition-opacity hover:opacity-90"
          style={{ background: TRAINER_COLORS.gradient, boxShadow: '0 0 30px rgba(96,165,250,0.25)' }}
        >
          Get Started →
        </Link>
      </motion.div>
    </section>
  )
}

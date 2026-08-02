'use client'

import Link from 'next/link'
import { motion, useReducedMotion } from 'framer-motion'
import { TRAINER_COLORS } from './palette'

// Phase 6.5 Section 1 — Hero. Self-serve positioning throughout: primary CTA
// is Get Started, never Book a Demo (that stays the Gym product's CTA).
export default function TrainerHero() {
  const reduceMotion = useReducedMotion()
  const fadeUp = (delay: number) => reduceMotion
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.4, delay } }
    : { initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.6, delay, ease: 'easeOut' as const } }

  return (
    <section className="relative w-full pt-32 pb-24 sm:pb-28 lg:pb-32 px-4 sm:px-6 overflow-hidden">
      <div
        aria-hidden="true"
        className="absolute left-1/2 -translate-x-1/2 -top-24 w-[560px] h-[560px] max-w-full rounded-full -z-10"
        style={{ background: TRAINER_COLORS.accentSoft, filter: 'blur(120px)' }}
      />
      <div className="max-w-3xl mx-auto text-center">
        <motion.div
          {...fadeUp(0)}
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full mb-7 text-xs font-semibold uppercase tracking-widest"
          style={{ background: TRAINER_COLORS.accentSoft, border: `1px solid ${TRAINER_COLORS.accent}4d`, color: TRAINER_COLORS.accent }}
        >
          For Personal Trainers
        </motion.div>

        <motion.h1
          {...fadeUp(0.08)}
          className="font-syne font-black text-white text-4xl sm:text-5xl md:text-6xl leading-[1.08] mb-6"
        >
          Your coaching.<br />Scaled, not diluted.
        </motion.h1>

        <motion.p {...fadeUp(0.16)} className="text-white/55 text-base sm:text-lg leading-relaxed max-w-xl mx-auto mb-10">
          Vytal gives independent personal trainers an intelligence layer for managing personalized
          training, nutrition, body-composition insight and client progress — so your attention scales
          with your roster, not against it.
        </motion.p>

        <motion.div {...fadeUp(0.24)} className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            href="/get-started?audience=trainer"
            className="w-full sm:w-auto px-8 py-4 rounded-full font-semibold text-black text-base text-center transition-opacity hover:opacity-90"
            style={{ background: TRAINER_COLORS.gradient, boxShadow: '0 0 36px rgba(59,130,246,0.3)' }}
          >
            Get Started
          </Link>
          <a
            href="#how-it-works"
            className="w-full sm:w-auto px-8 py-4 rounded-full font-semibold text-white text-base text-center transition-colors hover:bg-white/5"
            style={{ border: '1px solid rgba(255,255,255,0.15)' }}
          >
            See How It Works
          </a>
        </motion.div>
      </div>
    </section>
  )
}

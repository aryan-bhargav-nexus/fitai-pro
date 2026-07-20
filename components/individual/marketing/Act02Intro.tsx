'use client'

import Link from 'next/link'
import { motion, useReducedMotion } from 'framer-motion'
import { INDIVIDUAL_COLORS } from '../palette'

// Act 2 — Vytal Individual, introduced. Replaces the old waitlist-era hero:
// same visual weight, but the CTA now goes straight to account creation
// (no waitlist, no "coming soon") since Individual is a live, standalone
// product as of Phase 2.
export default function Act02Intro() {
  const reduceMotion = useReducedMotion()

  return (
    <section className="relative w-full pt-16 pb-28 px-4 sm:px-6 overflow-hidden">
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10"
        style={{
          background: `radial-gradient(ellipse 70% 50% at 50% -10%, rgba(59,130,246,0.16) 0%, transparent 60%),
                       radial-gradient(ellipse 60% 40% at 80% 10%, rgba(16,185,129,0.10) 0%, transparent 60%)`,
        }}
      />

      <div className="max-w-3xl mx-auto text-center">
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.5 }}
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full mb-8 text-xs font-semibold tracking-wide"
          style={{ background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.25)', color: INDIVIDUAL_COLORS.blue }}
        >
          <span className="w-1.5 h-1.5 rounded-full" style={{ background: INDIVIDUAL_COLORS.emerald }} />
          Vytal Individual
        </motion.div>

        <motion.h1
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.6, delay: 0.05 }}
          className="font-syne font-black text-4xl sm:text-5xl md:text-6xl text-white leading-[1.08] mb-6"
        >
          Personal fitness intelligence, built entirely around you.
        </motion.h1>

        <motion.p
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="text-white/50 text-base sm:text-lg leading-relaxed max-w-xl mx-auto mb-10"
        >
          Training and nutrition plans that understand your equipment, your goals and your body —
          plus VYRA, an AI companion that explains every recommendation and never changes your plan
          without asking. Built on the same Vytal Intelligence platform trusted by gyms.
        </motion.p>

        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.6, delay: 0.15 }}
          className="flex flex-col sm:flex-row items-center justify-center gap-4"
        >
          <Link
            href="/individual/signup"
            className="inline-block px-8 py-3.5 rounded-full font-semibold text-black text-sm transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            style={{ background: INDIVIDUAL_COLORS.gradient }}
          >
            Get Started — it&rsquo;s free to start
          </Link>
          <a href="#vyra" className="text-white/40 hover:text-white/70 text-sm transition-colors">
            See how it works ↓
          </a>
        </motion.div>
      </div>
    </section>
  )
}

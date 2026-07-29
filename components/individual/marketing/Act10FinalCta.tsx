'use client'

import Link from 'next/link'
import { motion, useReducedMotion } from 'framer-motion'
import { INDIVIDUAL_COLORS, glassCard } from '../palette'

// Act 10 — Final CTA. The close of the narrative: a direct, single-purpose
// call to create an account. No waitlist, no "Book a Demo" (that CTA
// belongs to the Gym product only).
export default function Act10FinalCta() {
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
          Your plan should already know this about you.
        </h2>
        <p className="text-white/50 text-sm sm:text-base leading-relaxed max-w-md mx-auto mb-9">
          Create your account and get a training and nutrition plan built around your goals,
          your equipment, and your life — with VYRA alongside you the whole way.
        </p>
        <Link
          href="/individual/signup"
          className="inline-block px-9 py-4 rounded-full font-bold text-black text-base transition-opacity hover:opacity-90"
          style={{ background: INDIVIDUAL_COLORS.gradient, boxShadow: '0 0 30px rgba(16,185,129,0.25)' }}
        >
          Get Started →
        </Link>
        <p className="text-white/25 text-xs mt-5">Create your account, then choose a plan — full access begins the moment payment clears.</p>
      </motion.div>
    </section>
  )
}

'use client'

import Link from 'next/link'
import { motion, useReducedMotion } from 'framer-motion'

const cardBase = {
  background: 'rgba(17,20,26,0.55)',
  border: '1px solid rgba(255,255,255,0.08)',
  backdropFilter: 'blur(20px)',
  WebkitBackdropFilter: 'blur(20px)',
}

// Cards are meant to feel like entering a different world, not just a link
// with a hover state — each lifts, gains a soft glow in its own accent color,
// and its inner glow wash brightens, while the CTA's arrow nudges forward.
export default function GatewayChoiceCards() {
  const reduceMotion = useReducedMotion()

  return (
    <div className="grid sm:grid-cols-2 gap-5 w-full max-w-3xl">
      <motion.div
        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.3 }}
        whileHover={reduceMotion ? undefined : { y: -6, scale: 1.015, borderColor: 'rgba(59,130,246,0.45)', boxShadow: '0 24px 60px -20px rgba(59,130,246,0.35)' }}
        className="group relative overflow-hidden rounded-3xl p-8 flex flex-col transition-colors"
        style={cardBase}
      >
        <div
          className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
          style={{ background: 'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(59,130,246,0.14) 0%, transparent 70%)' }}
        />
        <div className="relative text-xs font-bold uppercase tracking-widest mb-4" style={{ color: '#3B82F6' }}>
          For Gym Owners &amp; Trainers
        </div>
        <p className="relative text-white/55 text-sm leading-relaxed mb-8 flex-1">
          Monitor your members with continuous intelligence, actionable insights and personalized coaching.
        </p>
        <Link
          href="/gyms"
          className="relative inline-flex items-center gap-1.5 self-start px-6 py-3 rounded-full font-semibold text-black text-sm transition-opacity group-hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
          style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)' }}
        >
          <span>Explore Vytal for Gyms</span>
          <span className="transition-transform duration-300 group-hover:translate-x-1">→</span>
        </Link>
      </motion.div>

      <motion.div
        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.4 }}
        whileHover={reduceMotion ? undefined : { y: -6, scale: 1.015, borderColor: 'rgba(16,185,129,0.45)', boxShadow: '0 24px 60px -20px rgba(16,185,129,0.35)' }}
        className="group relative overflow-hidden rounded-3xl p-8 flex flex-col transition-colors"
        style={cardBase}
      >
        <div
          className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
          style={{ background: 'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(16,185,129,0.14) 0%, transparent 70%)' }}
        />
        <div className="relative text-xs font-bold uppercase tracking-widest mb-4" style={{ color: '#10B981' }}>
          For Individuals
        </div>
        <p className="relative text-white/55 text-sm leading-relaxed mb-2 flex-1">
          Experience the future of intelligent personal fitness.
        </p>
        <p className="relative text-white/35 text-xs leading-relaxed mb-8">
          Join our private beta.
        </p>
        <Link
          href="/individual"
          className="relative inline-flex items-center gap-1.5 self-start px-6 py-3 rounded-full font-semibold text-black text-sm transition-opacity group-hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
          style={{ background: 'linear-gradient(135deg, #10B981, #3B82F6)' }}
        >
          <span>Explore Vytal Individual</span>
          <span className="transition-transform duration-300 group-hover:translate-x-1">→</span>
        </Link>
      </motion.div>
    </div>
  )
}

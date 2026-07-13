'use client'

import { motion, useReducedMotion } from 'framer-motion'
import TrustExperience from './TrustExperience'
import { HONEST_DEMONSTRATION_STATEMENT } from '@/lib/home-story/trustStory'
import StoryAtmosphere from '../shared/StoryAtmosphere'

// Website Phase 8 — Trust + Objection Handling. Begins immediately after
// Phase 7's Product Depth Bento and answers "why should I trust Vytal with
// my gym and my members?" Deliberately not a logo wall, testimonial
// section, or security-badge grid (Part 4) — the site has no approved real
// customer proof to show, so trust is built entirely from demonstrated
// product behavior, cross-checked against the real repository during this
// phase's capability audit (see the Phase 8 report's Sections 3-21).
//
// Human Control is the primary trust principle (Part 11's own strategic
// preference, confirmed accurate by the audit — Trainer Intelligence's
// workflow has exactly 3 human-only transitions and no automatic
// intervention path anywhere in lib/services/trainerIntelligence.ts).
export default function TrustSection() {
  const reduceMotion = useReducedMotion()

  const reveal = (delay: number) => reduceMotion
    ? { initial: { opacity: 0 }, whileInView: { opacity: 1 }, viewport: { once: true, margin: '-80px' }, transition: { duration: 0.3 } }
    : { initial: { opacity: 0, y: 16 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-80px' }, transition: { duration: 0.5, delay } }

  return (
    <section id="trust" className="relative isolate w-full py-20 md:py-28 px-4 sm:px-6" style={{ background: '#060606' }}>
      <StoryAtmosphere act={5} />
      <div className="max-w-2xl mx-auto text-center mb-14 md:mb-16">
        <motion.div {...reveal(0)} className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: '#3B82F6' }}>
          Built with boundaries
        </motion.div>
        <motion.h2 {...reveal(0.1)} className="font-syne font-black text-3xl sm:text-4xl md:text-5xl text-white mb-5 leading-tight">
          Powerful where it should be.<br />Human where it matters.
        </motion.h2>
        <motion.p {...reveal(0.2)} className="text-white/50 text-base leading-relaxed max-w-xl mx-auto">
          Vytal is designed to surface intelligence, explain why it matters, and keep decisions with the
          people running your gym.
        </motion.p>
      </div>

      <TrustExperience />

      <motion.div {...reveal(0)} className="max-w-lg mx-auto text-center mt-16 md:mt-20 pt-8" style={{ borderTop: '1px solid #1a1a1a' }}>
        <p className="text-white/30 text-sm leading-relaxed mb-8">{HONEST_DEMONSTRATION_STATEMENT}</p>
        <h3 className="font-syne font-black text-2xl sm:text-3xl text-white leading-tight">
          Built to support your team.<br />Not replace it.
        </h3>
      </motion.div>
    </section>
  )
}

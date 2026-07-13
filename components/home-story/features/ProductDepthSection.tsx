'use client'

import { motion, useReducedMotion } from 'framer-motion'
import FeatureBento from './FeatureBento'
import StoryAtmosphere from '../shared/StoryAtmosphere'

// Website Phase 7 — Product Depth. Begins immediately after Phase 6's
// Great Zoom Out / Vytal Intelligence Loop and answers "what else does
// Vytal actually give my gym?" Deliberately a pacing change, not a
// continuation of Phase 6's cinematic scroll-driven camera sequence
// (Part 24: "PHASE 6: CINEMATIC. PHASE 7: EXPLORATORY.") — a normal,
// spacious section with a simple entrance, then a product gallery the
// visitor can look through at their own pace.
//
// The 5 tiles below were selected after a full repository capability audit
// (see the Phase 7 report's Sections 3-18) specifically to avoid repeating
// what Phases 1-6 already demonstrated at length (member profile, BCA,
// assessment, workout, nutrition, check-ins, Trainer Intelligence, evidence,
// recommended actions, workflow, multi-member feed) — every capability here
// is either shown nowhere else on the site (AI Coach, onboarding, member
// search, data export) or shown from a deliberately different angle
// (check-in history is the staff-facing "look back over time" view, not
// the member's own check-in experience Phase 3 already covered).
export default function ProductDepthSection() {
  const reduceMotion = useReducedMotion()

  const reveal = (delay: number) => reduceMotion
    ? { initial: { opacity: 0 }, whileInView: { opacity: 1 }, viewport: { once: true, margin: '-80px' }, transition: { duration: 0.3 } }
    : { initial: { opacity: 0, y: 16 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-80px' }, transition: { duration: 0.5, delay } }

  return (
    <section id="features" className="relative isolate w-full py-20 md:py-28 px-4 sm:px-6" style={{ background: '#000' }}>
      <StoryAtmosphere act={5} />
      <div className="max-w-6xl mx-auto">
        <div className="max-w-2xl mx-auto text-center mb-14 md:mb-16">
          <motion.div {...reveal(0)} className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: '#3B82F6' }}>
            Built into Vytal
          </motion.div>
          <motion.h2 {...reveal(0.1)} className="font-syne font-black text-3xl sm:text-4xl md:text-5xl text-white mb-5 leading-tight">
            More depth. Same connected system.
          </motion.h2>
          <motion.p {...reveal(0.2)} className="text-white/50 text-base leading-relaxed max-w-xl mx-auto">
            The intelligence layer is only part of the experience. Vytal brings additional, real
            capabilities to your members and your team — built around the same connected context.
          </motion.p>
        </div>

        <FeatureBento />
      </div>
    </section>
  )
}

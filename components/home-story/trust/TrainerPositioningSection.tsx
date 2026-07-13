'use client'

import { motion, useReducedMotion } from 'framer-motion'
import HumanControlPreview from './HumanControlPreview'
import StoryAtmosphere from '../shared/StoryAtmosphere'

// Narrative Reorder Pass — early trainer-replacement objection resolution.
// Sits between ProblemSection and MemberStoryIntro (see the reorder
// report's Section 5 for the insertion-point decision) so a gym owner
// forms the right impression of Vytal's role BEFORE the long Member
// Experience story begins, rather than only learning this near the end of
// the site (the Founder's identified strategic gap).
//
// Deliberately short (Part 15: "a fast, memorable objection-resolution
// moment," not another multi-viewport sequence) — one screen's worth of
// content, no sticky/pinned mechanic, no interactive tab system (that
// remains TrustSection's job later, with deeper evidence). This section's
// only job is POSITIONING; full DEMONSTRATION still belongs to
// IntelligenceResolutionSection and full deeper TRUST evidence still
// belongs to the late TrustSection (Sections 19-20 of the reorder report).
export default function TrainerPositioningSection() {
  const reduceMotion = useReducedMotion()

  const reveal = (delay: number) => reduceMotion
    ? { initial: { opacity: 0 }, whileInView: { opacity: 1 }, viewport: { once: true, margin: '-80px' }, transition: { duration: 0.3 } }
    : { initial: { opacity: 0, y: 16 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-80px' }, transition: { duration: 0.5, delay } }

  return (
    <section id="trainer-positioning" className="relative isolate w-full py-20 md:py-24 px-4 sm:px-6" style={{ background: '#000' }}>
      <StoryAtmosphere act={1} />
      <div className="max-w-5xl mx-auto grid md:grid-cols-2 gap-10 md:gap-16 items-center">
        <div className="text-center md:text-left">
          <motion.div {...reveal(0)} className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: '#3B82F6' }}>
            Built for trainers
          </motion.div>
          <motion.h2 {...reveal(0.1)} className="font-syne font-black text-3xl sm:text-4xl md:text-5xl text-white mb-5 leading-tight">
            Built to support trainers.<br />Not replace them.
          </motion.h2>
          <motion.p {...reveal(0.2)} className="text-white/50 text-base leading-relaxed max-w-md mx-auto md:mx-0 mb-4">
            Vytal connects member data, surfaces what deserves attention, and explains why. Your
            trainers keep the relationship, the judgment, and the final decision.
          </motion.p>
          <motion.p {...reveal(0.3)} className="text-white/70 text-sm font-medium">Vytal recommends. Your team decides.</motion.p>
        </div>

        <div>
          <HumanControlPreview />
        </div>
      </div>
    </section>
  )
}

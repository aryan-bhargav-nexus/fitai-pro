'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { memberStory } from '@/lib/home-story/memberStory'
import { scoreColor } from '@/lib/design/tokens'
import TrainerIntelligenceResolutionMock from './TrainerIntelligenceResolutionMock'
import StoryAtmosphere from '../shared/StoryAtmosphere'

// Website Phase 4, Part A — Intelligence Resolution. Picks up exactly where
// Phase 3's Emerging Pattern ended ("One check-in is data. A pattern is
// intelligence.") and answers the question that visual left open: what does
// Vytal do with the pattern? Deliberately does NOT reintroduce Arjun's
// profile/BCA/assessment/workout/nutrition/check-ins — the visitor already
// has that context.
//
// Architecture choice: rather than extending the Phase 3 sticky-stage
// mechanic (which is coupled to a 6-item scroll sequence), this is a single
// self-contained moment. The "strongest animation moment" requirement is
// met through TrainerIntelligenceResolutionMock's own internal staged
// reveal (same technique Phase 3.5 used for Weekly Check-ins/Emerging
// Pattern) — so desktop and mobile share the identical motion and
// component, and no new sticky/scroll-hijack logic was needed on either
// breakpoint.
export default function IntelligenceResolutionSection() {
  const reduceMotion = useReducedMotion()
  const { checkins } = memberStory

  const reveal = (delay: number) => reduceMotion
    ? { initial: { opacity: 0 }, whileInView: { opacity: 1 }, viewport: { once: true, margin: '-80px' }, transition: { duration: 0.3 } }
    : { initial: { opacity: 0, y: 16 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-80px' }, transition: { duration: 0.5, delay } }

  return (
    <section id="intelligence-resolution" className="relative isolate w-full py-20 md:py-28 px-4 sm:px-6" style={{ background: '#000' }}>
      <StoryAtmosphere act={3} />
      <div className="max-w-5xl mx-auto grid md:grid-cols-2 gap-12 md:gap-16 items-center">
        <div className="text-center md:text-left order-2 md:order-1">
          {/* Pattern recap — a compact, non-interactive echo of the Emerging
              Pattern bars the visitor just saw, so this section reads as a
              continuation, not a new topic. */}
          <motion.div {...reveal(0)} className="flex items-center justify-center md:justify-start gap-1.5 mb-5">
            {checkins.map(c => (
              <span key={c.weekLabel} className="w-2 h-2 rounded-full" style={{ background: scoreColor(c.recoveryScore) }} aria-hidden="true" />
            ))}
            <span className="text-white/30 text-[11px] uppercase tracking-widest ml-2">The pattern you just saw</span>
          </motion.div>

          <motion.div {...reveal(0.1)} className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: '#22D3EE' }}>
            From pattern to action
          </motion.div>
          <motion.h2 {...reveal(0.2)} className="font-syne font-black text-3xl sm:text-4xl md:text-5xl text-white mb-5 leading-tight">
            Now the right person knows.
          </motion.h2>
          <motion.p {...reveal(0.3)} className="text-white/50 text-base leading-relaxed max-w-md mx-auto md:mx-0">
            Vytal turns connected member context into explainable intelligence — showing who needs
            attention, why, and what a trainer should consider doing next.
          </motion.p>
        </div>

        <div className="order-1 md:order-2">
          <TrainerIntelligenceResolutionMock />
        </div>
      </div>
    </section>
  )
}

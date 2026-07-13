'use client'

import { motion, useReducedMotion } from 'framer-motion'
import IntelligenceFeedMock from './IntelligenceFeedMock'
import TrainerIntelligenceResolutionMock from '../intelligence/TrainerIntelligenceResolutionMock'
import StoryAtmosphere from '../shared/StoryAtmosphere'

// Website Phase 5 — the Gym Owner Experience. Begins exactly where Phase
// 4's Perspective Switch ended (one member -> many members) and answers
// "what does the gym team actually do with this?" Does not reintroduce
// Arjun's profile/BCA/assessment/workout/nutrition/check-ins/pattern/
// signal architecture — the visitor already has that context from Phases
// 3-4.
//
// Reuses TrainerIntelligenceResolutionMock (built for Phase 4) unchanged as
// the "selected member" detail view, rather than building a near-duplicate
// component — the story here is literally "here is that same resolved
// intelligence, now shown as one item selected from a prioritized feed of
// several members," so reusing the identical component is both leaner and
// a stronger continuity callback than rebuilding it.
const WORKFLOW_STEPS = ['Unreviewed', 'Acknowledged', 'Actioned'] as const

function WorkflowProgressDemo() {
  const reduceMotion = useReducedMotion()

  return (
    <div className="w-full max-w-md mx-auto rounded-2xl p-5 sm:p-6" style={{ background: '#111', border: '1px solid #1a1a1a' }}>
      <div className="text-white/30 text-[11px] uppercase tracking-widest mb-5">How Arjun&rsquo;s item moves through your team&rsquo;s workflow</div>
      <div className="relative flex items-center justify-between mb-3">
        <motion.div
          aria-hidden="true"
          className="absolute left-0 top-1/2 h-px w-full origin-left -translate-y-1/2"
          style={{ background: 'linear-gradient(90deg, #3B82F6, #22D3EE)' }}
          initial={reduceMotion ? { opacity: 1, scaleX: 1 } : { scaleX: 0 }}
          whileInView={{ scaleX: 1 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 1, delay: 0.2, ease: 'easeInOut' }}
        />
        {WORKFLOW_STEPS.map((step, i) => (
          <motion.div
            key={step}
            className="relative z-10 flex flex-col items-center gap-2"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.7 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.4, delay: reduceMotion ? 0 : 0.3 + i * 0.35 }}
          >
            <span
              className="w-3 h-3 rounded-full"
              style={{ background: i === WORKFLOW_STEPS.length - 1 ? '#22D3EE' : '#0a0a0a', border: '2px solid #3B82F6' }}
            />
            <span className="text-white/50 text-[10px] font-mono uppercase tracking-wider">{step}</span>
          </motion.div>
        ))}
      </div>
      <p className="text-white/30 text-xs leading-relaxed text-center pt-3 mt-2" style={{ borderTop: '1px solid #1a1a1a' }}>
        Every action is recorded — so your team always knows what still needs review and what has
        already been handled.
      </p>
    </div>
  )
}

export default function GymOwnerExperienceSection() {
  const reduceMotion = useReducedMotion()

  const reveal = (delay: number) => reduceMotion
    ? { initial: { opacity: 0 }, whileInView: { opacity: 1 }, viewport: { once: true, margin: '-80px' }, transition: { duration: 0.3 } }
    : { initial: { opacity: 0, y: 16 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-80px' }, transition: { duration: 0.5, delay } }

  return (
    <section id="gym-owner-experience" className="relative isolate w-full py-20 md:py-28 px-4 sm:px-6" style={{ background: '#000' }}>
      <StoryAtmosphere act={4} />
      <div className="max-w-2xl mx-auto text-center mb-14 md:mb-16">
        <motion.div {...reveal(0)} className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: '#3B82F6' }}>
          The Gym Owner Experience
        </motion.div>
        <motion.h2 {...reveal(0.1)} className="font-syne font-black text-3xl sm:text-4xl md:text-5xl text-white mb-5 leading-tight">
          See what needs attention.
        </motion.h2>
        <motion.p {...reveal(0.2)} className="text-white/50 text-base leading-relaxed max-w-xl mx-auto">
          Vytal organizes member intelligence into one prioritized view — helping your team focus on
          the right members, understand why they surfaced, and decide what to do next.
        </motion.p>
      </div>

      <div className="max-w-5xl mx-auto grid md:grid-cols-2 gap-10 md:gap-12 items-start mb-16 md:mb-20">
        <div>
          <motion.p {...reveal(0)} className="text-white/30 text-[11px] uppercase tracking-widest text-center md:text-left mb-3">
            Multiple members, one prioritized view
          </motion.p>
          <IntelligenceFeedMock />
        </div>
        <div>
          <motion.p {...reveal(0.15)} className="text-white/30 text-[11px] uppercase tracking-widest text-center md:text-left mb-3">
            Vytal surfaces Arjun first
          </motion.p>
          <TrainerIntelligenceResolutionMock />
        </div>
      </div>

      <div className="max-w-2xl mx-auto text-center mb-10 md:mb-12">
        <motion.div {...reveal(0)} className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: '#22D3EE' }}>
          Intelligence for your team
        </motion.div>
        <motion.h3 {...reveal(0.1)} className="font-syne font-black text-2xl sm:text-3xl text-white mb-4 leading-tight">
          Vytal surfaces the signal.<br />Your team decides what happens next.
        </motion.h3>
        <motion.p {...reveal(0.2)} className="text-white/50 text-sm sm:text-base leading-relaxed max-w-lg mx-auto">
          Review the evidence, understand the recommendation, and keep track of what your team has
          handled.
        </motion.p>
      </div>

      <div className="mb-16 md:mb-20">
        <WorkflowProgressDemo />
      </div>

      <div className="max-w-2xl mx-auto text-center">
        <motion.div {...reveal(0)} className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: '#3B82F6' }}>
          From data to visibility
        </motion.div>
        <motion.h3 {...reveal(0.1)} className="font-syne font-black text-2xl sm:text-3xl text-white mb-5 leading-tight">
          Know what needs attention.<br />Know why.<br />Know what your team has handled.
        </motion.h3>
      </div>
    </section>
  )
}

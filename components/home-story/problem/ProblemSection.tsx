'use client'

import { motion, useReducedMotion } from 'framer-motion'
import DataToIntelligenceVisual from './DataToIntelligenceVisual'
import StoryAtmosphere from '../shared/StoryAtmosphere'

// Quieter, explanatory pacing (Part 29) — deliberately less visually loud
// than the hero. The problem is interpretation, not software absence
// (Part 18): most gym software records activity but doesn't explain what
// member behavior means.
export default function ProblemSection() {
  const reduceMotion = useReducedMotion()

  return (
    <section id="problem" className="relative isolate w-full py-24 md:py-28 px-4 sm:px-6" style={{ background: '#060606' }}>
      <StoryAtmosphere act={1} />
      <div className="max-w-5xl mx-auto">
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.6 }}
          className="text-center max-w-2xl mx-auto mb-16"
        >
          <h2 className="font-syne font-black text-3xl sm:text-4xl md:text-5xl text-white leading-tight mb-4">
            Your gym already has the data.<br />The problem is knowing what it means.
          </h2>
          <p className="text-white/50 text-base leading-relaxed">
            Attendance. Body composition. Plans. Check-ins. Member feedback. Most systems store the
            information. Vytal connects it.
          </p>
        </motion.div>

        <DataToIntelligenceVisual />
      </div>
    </section>
  )
}

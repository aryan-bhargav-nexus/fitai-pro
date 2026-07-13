'use client'

import { motion, useReducedMotion } from 'framer-motion'
import MemberProfileMock from './MemberProfileMock'
import StoryAtmosphere from '../shared/StoryAtmosphere'

// Begins the continuous member story (Part 24) — introduces Arjun only.
// The full PROFILE -> BCA -> ASSESSMENT -> WORKOUT -> NUTRITION -> CHECK-INS
// -> PATTERN -> SIGNAL -> TRAINER INTELLIGENCE sequence is later phases.
//
// Careful phrasing per Part 25: Phase 5B AI memory retrieval is not
// implemented, so this copy says "structured understanding" / "connected
// member data" — never "Vytal remembers everything about Arjun."
export default function MemberStoryIntro() {
  const reduceMotion = useReducedMotion()

  return (
    <section id="member-story" className="relative isolate w-full py-24 md:py-28 px-4 sm:px-6">
      <StoryAtmosphere act={2} />
      <div className="max-w-5xl mx-auto grid md:grid-cols-2 gap-12 items-center">
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, x: -20 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.6 }}
          className="text-center md:text-left"
        >
          <div className="text-xs font-bold uppercase tracking-widest mb-4" style={{ color: '#22D3EE' }}>
            One demo member. Continuous understanding.
          </div>
          <h2 className="font-syne font-black text-3xl sm:text-4xl md:text-5xl text-white mb-5">
            Meet Arjun.
          </h2>
          <p className="text-white/50 text-base leading-relaxed max-w-md mx-auto md:mx-0 mb-3">
            Arjun is a fictional member profile created to demonstrate how Vytal works — not a real
            Vytal customer.
          </p>
          <p className="text-white/50 text-base leading-relaxed max-w-md mx-auto md:mx-0">
            His goals, body-composition data, plans, attendance and weekly feedback don&rsquo;t live as
            isolated records. Vytal connects them into a structured, evolving understanding of the
            member.
          </p>
        </motion.div>

        <MemberProfileMock />
      </div>
    </section>
  )
}

'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { BOOK_DEMO_HREF } from '../navigation/HomeNav'
import TrainerIntelligenceHeroMock from './TrainerIntelligenceHeroMock'
import StoryAtmosphere from '../shared/StoryAtmosphere'

// Hero strategic objective (Part 7): explain Vytal in ~5-10 seconds —
// what it is, who it's for, why it matters — without generic AI framing.
// The product (Trainer Intelligence) is the visual centerpiece, not an
// abstract animation, per the Founder's explicit modification.
export default function HeroSection() {
  const reduceMotion = useReducedMotion()

  const fadeUp = (delay: number) => reduceMotion
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.4, delay } }
    : { initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.6, delay, ease: 'easeOut' as const } }

  return (
    <section id="hero" className="relative isolate w-full pt-32 pb-20 md:pt-40 md:pb-28 px-4 sm:px-6 overflow-hidden">
      <StoryAtmosphere act={1} />
      {/* Restrained ambient background — near-black dominant, a very
          subtle radial glow behind the product mockup only. No particles,
          no orb, no unrelated 3D. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{ background: 'radial-gradient(ellipse 60% 50% at 75% 40%, rgba(59,130,246,0.10) 0%, transparent 70%)' }}
      />

      <div className="max-w-6xl mx-auto relative z-10 grid lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] gap-12 lg:gap-10 items-center">
        <div className="text-center lg:text-left">
          <motion.div {...fadeUp(0)} className="inline-block mb-5 px-3.5 py-1.5 rounded-full text-xs font-semibold uppercase tracking-widest" style={{ background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.3)', color: '#22D3EE' }}>
            Member Intelligence for Gyms
          </motion.div>

          <motion.h1 {...fadeUp(0.1)} className="font-syne font-black text-white text-[2.1rem] leading-[1.12] sm:text-5xl sm:leading-[1.1] md:text-6xl md:leading-[1.08] mb-6">
            Know who needs attention.<br />Know why.<br />Know what to do next.
          </motion.h1>

          <motion.p {...fadeUp(0.2)} className="text-white/55 text-base sm:text-lg leading-relaxed max-w-xl mx-auto lg:mx-0 mb-9">
            Vytal turns member check-ins, attendance and body-composition data into explainable
            intelligence your trainers can act on.
          </motion.p>

          <motion.div {...fadeUp(0.3)} className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3">
            <a
              href={BOOK_DEMO_HREF}
              className="w-full sm:w-auto px-8 py-4 rounded-full font-semibold text-black text-base text-center transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
              style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)', boxShadow: '0 0 36px rgba(59,130,246,0.35)' }}
            >
              Book a Demo →
            </a>
            <a
              href="#problem"
              className="w-full sm:w-auto px-8 py-4 rounded-full font-semibold text-white text-base text-center transition-colors hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3B82F6]"
              style={{ border: '1px solid rgba(255,255,255,0.15)' }}
            >
              See How Vytal Works
            </a>
          </motion.div>
        </div>

        <div>
          <TrainerIntelligenceHeroMock />
        </div>
      </div>
    </section>
  )
}

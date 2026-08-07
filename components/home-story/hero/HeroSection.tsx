'use client'

import { useRef } from 'react'
import Image from 'next/image'
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { BOOK_DEMO_HREF } from '../navigation/HomeNav'
import TrainerIntelligenceHeroMock from './TrainerIntelligenceHeroMock'

// Hero strategic objective (Part 7): explain Vytal in ~5-10 seconds —
// what it is, who it's for, why it matters — without generic AI framing.
// The product (Trainer Intelligence) is the visual centerpiece, not an
// abstract animation, per the Founder's explicit modification.
export default function HeroSection() {
  const reduceMotion = useReducedMotion()
  const sectionRef = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ['start start', 'end start'] })
  const parallaxY = useTransform(scrollYProgress, [0, 1], reduceMotion ? [0, 0] : [0, 30])

  const fadeUp = (delay: number) => reduceMotion
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.4, delay } }
    : { initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.6, delay, ease: 'easeOut' as const } }

  return (
    <section ref={sectionRef} id="hero" className="relative isolate w-full pt-36 pb-24 md:pt-48 md:pb-32 px-4 sm:px-6 overflow-hidden bg-background">
      {/* Cinematic photography background, athlete kept as focal point via
          object-position, layered with a black overlay (text legibility), a
          left gradient (copy sits on the left column) and a bottom fade
          (blends into bg-background at the section edge). A slow one-time
          Ken Burns scale plus a barely-perceptible scroll parallax on the
          photo layer only — overlays stay pinned to the section box. */}
      <div className="absolute inset-0 z-0 overflow-hidden">
        <motion.div
          className="absolute -inset-y-8 inset-x-0"
          style={{ y: parallaxY }}
          initial={{ scale: 1 }}
          animate={{ scale: 1.03 }}
          transition={{ duration: reduceMotion ? 0 : 18, ease: 'easeOut' }}
        >
          <Image
            src="/images/editorial/website-hero.png"
            alt="Athlete training on the gym floor"
            fill
            priority
            quality={100}
            className="object-cover"
            style={{ objectPosition: '45% 20%' }}
          />
        </motion.div>
        <div aria-hidden="true" className="absolute inset-0 bg-black/40" />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{ background: 'linear-gradient(90deg, rgba(0,0,0,0.8) 0%, rgba(0,0,0,0.38) 45%, transparent 75%)' }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{ background: 'linear-gradient(180deg, transparent 55%, rgba(0,0,0,0.85) 100%)' }}
        />
      </div>

      <div className="max-w-6xl mx-auto relative z-10 grid lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.05fr)] gap-12 lg:gap-10 items-center">
        <div className="text-center lg:text-left">
          <motion.div {...fadeUp(0)} className="inline-block mb-6 px-3.5 py-1.5 rounded-full text-xs font-semibold uppercase tracking-widest border border-border text-white/60">
            Member Intelligence for Gyms
          </motion.div>

          <motion.h1 {...fadeUp(0.1)} className="font-syne font-black text-white text-[2.35rem] leading-[1.1] sm:text-5xl sm:leading-[1.08] md:text-[3.75rem] md:leading-[1.05] mb-7 tracking-tight">
            Know who needs attention.<br />Know why.<br />Know what to do next.
          </motion.h1>

          <motion.p {...fadeUp(0.2)} className="text-white/55 text-base sm:text-lg leading-relaxed max-w-xl mx-auto lg:mx-0 mb-10">
            Vytal turns member check-ins, attendance and body-composition data into explainable
            intelligence your trainers can act on.
          </motion.p>

          <motion.div {...fadeUp(0.3)} className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3">
            <a
              href={BOOK_DEMO_HREF}
              className="w-full sm:w-auto px-8 py-4 rounded-full font-semibold text-black bg-white text-base text-center transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            >
              Book a Demo →
            </a>
            <a
              href="#problem"
              className="w-full sm:w-auto px-8 py-4 rounded-full font-semibold text-white text-base text-center transition-colors hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent border border-fg/15"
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

'use client'

import Image from 'next/image'
import { motion, useReducedMotion } from 'framer-motion'
import { BOOK_DEMO_HREF } from '../navigation/HomeNav'
import TrainerIntelligenceHeroMock from './TrainerIntelligenceHeroMock'
import PhotographyBlock from '@/components/marketing/PhotographyBlock'

// Hero strategic objective (Part 7): explain Vytal in ~5-10 seconds —
// what it is, who it's for, why it matters — without generic AI framing.
// The product (Trainer Intelligence) is the visual centerpiece, not an
// abstract animation, per the Founder's explicit modification.
//
// Phase 2A (Homepage) — the brief asks for photography as a first-class
// hero element, but the earlier product-centrism decision above is still
// correct and shouldn't be undone: a fabricated dashboard is more
// convincing than a fabricated photograph, and Trainer Intelligence is the
// actual thing being sold. Photography is added as a supporting frame
// beside the copy (a "who this is for" beat) rather than displacing the
// product mock, which stays the dominant right-hand element. On smaller
// viewports the photography frame drops out entirely rather than stacking
// three deep — the product mock and the CTA matter more on mobile than an
// illustrative photo.
export default function HeroSection() {
  const reduceMotion = useReducedMotion()

  const fadeUp = (delay: number) => reduceMotion
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.4, delay } }
    : { initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.6, delay, ease: 'easeOut' as const } }

  return (
    <section id="hero" className="relative isolate w-full pt-36 pb-24 md:pt-48 md:pb-32 px-4 sm:px-6 overflow-hidden bg-background">
      {/* Cinematic photography background, athlete kept as focal point via
          object-position, layered with a black overlay (text legibility), a
          left gradient (copy sits on the left column) and a bottom fade
          (blends into bg-background at the section edge). */}
      <div className="absolute inset-0 z-0">
        <Image
          src="/images/editorial/website-hero.png"
          alt="Athlete training on the gym floor"
          fill
          priority
          quality={100}
          className="object-cover"
          style={{ objectPosition: '60% 35%' }}
        />
        <div aria-hidden="true" className="absolute inset-0 bg-black/55" />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{ background: 'linear-gradient(90deg, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.45) 45%, transparent 75%)' }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{ background: 'linear-gradient(180deg, transparent 55%, rgba(0,0,0,0.9) 100%)' }}
        />
      </div>

      <div className="max-w-6xl mx-auto relative z-10 grid lg:grid-cols-[auto_minmax(0,0.85fr)_minmax(0,1.05fr)] gap-12 lg:gap-10 items-center">
        <div className="hidden lg:block w-32 self-stretch">
          <PhotographyBlock caption="Strength floor" aspect="3 / 5" className="h-full">
            <Image
              src="/images/editorial/hero-athlete.webp"
              alt="Athlete performing dumbbell curl"
              fill
              priority
              quality={95}
              sizes="128px"
              className="object-cover grayscale"
            />
          </PhotographyBlock>
        </div>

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

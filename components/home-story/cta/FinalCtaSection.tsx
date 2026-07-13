'use client'

import Link from 'next/link'
import { motion, useReducedMotion } from 'framer-motion'
import { BOOK_DEMO_HREF } from '../navigation/HomeNav'
import StoryAtmosphere from '../shared/StoryAtmosphere'

// Website Phase 9 — the Final CTA. Follows immediately after TrustSection's
// closing line ("Built to support your team. Not replace it.") and converts
// that confidence into one clear action. Deliberately restrained per Part
// 16/17: a calm, single-screen composition, not another giant
// scrollytelling sequence — the Great Zoom Out (untouched this phase, per
// explicit instruction) already earned the site's one cinematic moment.
//
// The small recap row below is a restrained textual callback to the
// journey the visitor just watched (Member Context -> Trainer Intelligence
// -> Gym Visibility -> Human Control), not a rebuilt diagram — four short
// labels, one whileInView stagger, nothing more.
const JOURNEY_RECAP = ['Member Context', 'Trainer Intelligence', 'Gym Visibility', 'Human Control']

export default function FinalCtaSection() {
  const reduceMotion = useReducedMotion()

  const reveal = (delay: number) => reduceMotion
    ? { initial: { opacity: 0 }, whileInView: { opacity: 1 }, viewport: { once: true, margin: '-80px' }, transition: { duration: 0.3 } }
    : { initial: { opacity: 0, y: 16 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-80px' }, transition: { duration: 0.5, delay } }

  return (
    <section id="cta" className="relative isolate w-full py-24 md:py-32 px-4 sm:px-6" style={{ background: '#000' }}>
      <StoryAtmosphere act={6} />
      <div className="max-w-2xl mx-auto text-center">
        <motion.div {...reveal(0)} className="flex flex-wrap items-center justify-center gap-2 mb-8">
          {JOURNEY_RECAP.map((label, i) => (
            <motion.span
              key={label}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true, margin: '-80px' }}
              transition={{ duration: 0.4, delay: reduceMotion ? 0 : 0.1 + i * 0.08 }}
              className="text-[11px] px-3 py-1.5 rounded-full font-semibold tracking-wide"
              style={{ background: 'rgba(59,130,246,0.06)', border: '1px solid rgba(59,130,246,0.2)', color: '#22D3EE' }}
            >
              {label}
            </motion.span>
          ))}
        </motion.div>

        <motion.div {...reveal(0.1)} className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: '#3B82F6' }}>
          See Vytal in action
        </motion.div>
        <motion.h2 {...reveal(0.2)} className="font-syne font-black text-3xl sm:text-4xl md:text-5xl text-white mb-5 leading-tight">
          See what Vytal could look like in your gym.
        </motion.h2>
        <motion.p {...reveal(0.3)} className="text-white/50 text-base leading-relaxed max-w-lg mx-auto mb-9">
          You&rsquo;ve seen how Vytal turns member data into explainable intelligence — while keeping
          your team in control. Let&rsquo;s see what that looks like inside your gym.
        </motion.p>

        <motion.div {...reveal(0.4)}>
          <Link
            href={BOOK_DEMO_HREF}
            className="inline-block px-9 py-4 rounded-full font-semibold text-black text-base transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)', boxShadow: '0 0 36px rgba(59,130,246,0.35)' }}
          >
            Book a Demo →
          </Link>
        </motion.div>
      </div>
    </section>
  )
}

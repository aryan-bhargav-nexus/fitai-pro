'use client'

import Link from 'next/link'
import { motion, useReducedMotion } from 'framer-motion'
import { plansForAudience } from '@/lib/billing/plans'
import { TRAINER_COLORS, glassCard } from './palette'

const inr = (n: number) => '₹' + n.toLocaleString('en-IN')

// Phase 6.5 Section 8 — Trainer Plans. All three tiers are launch plans —
// no "Coming Soon," no disabled CTA, no provisional-pricing language
// anywhere in this component. "Up to N active clients" is explained plainly
// underneath the grid (Phase 6.5 report Section 14 covers exactly what
// "active" currently means server-side).
export default function TrainerPlans() {
  const reduceMotion = useReducedMotion()
  const plans = plansForAudience('trainer')

  return (
    <section id="plans" className="w-full py-24 sm:py-28 lg:py-32 px-4 sm:px-6 scroll-mt-20">
      <div className="max-w-4xl mx-auto">
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.5 }}
          className="text-center mb-12"
        >
          <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: TRAINER_COLORS.accent }}>
            Plans
          </div>
          <h2 className="font-syne font-black text-3xl sm:text-4xl text-white">Sized to your client roster.</h2>
        </motion.div>

        <div className="grid sm:grid-cols-3 gap-5">
          {plans.map((p, i) => (
            <motion.div
              key={p.key}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.5, delay: reduceMotion ? 0 : i * 0.08 }}
              className="rounded-3xl p-7 relative"
              style={p.highlight ? { ...glassCard, border: `1px solid ${TRAINER_COLORS.accent}66` } : glassCard}
            >
              {p.highlight && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest text-black" style={{ background: TRAINER_COLORS.accent }}>
                  Most popular
                </div>
              )}
              <h3 className="font-syne font-bold text-lg text-white mb-1">{p.label.split(' — ')[0]}</h3>
              <p className="text-white/40 text-xs mb-4">Up to {p.memberCap} active clients</p>
              <div className="text-white text-3xl font-syne font-black mb-5">
                {inr(p.priceInr)}<span className="text-white/35 text-sm font-normal">/mo</span>
              </div>
              <Link
                href={`/get-started?audience=trainer&tier=${p.key}`}
                className="block text-center px-5 py-2.5 rounded-xl font-semibold text-sm"
                style={{ background: TRAINER_COLORS.accent, color: '#000' }}
              >
                Get Started
              </Link>
            </motion.div>
          ))}
        </div>

        <p className="text-white/30 text-xs text-center max-w-lg mx-auto mt-8 leading-relaxed">
          &ldquo;Active clients&rdquo; means clients currently on your roster. Removing a client frees up
          capacity for a new one — removal is permanent, so it&rsquo;s worth being deliberate about who you remove.
        </p>
        <p className="text-white/25 text-[11px] text-center mt-3">
          Prefer to talk it through first? <Link href="/book-demo" className="underline hover:text-white/50">Book a short call</Link> — self-serve signup is always available above.
        </p>
      </div>
    </section>
  )
}

'use client'

import { motion, useInView } from 'framer-motion'
import { useRef } from 'react'
import type { Audience } from '@/lib/audiences'

const BILLING_AUD: Record<string, string> = {
  gyms: 'gym', trainers: 'trainer', academies: 'academy', individuals: 'individual',
}

export default function AudienceCTA({ audience }: { audience: Audience }) {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-80px' })
  const accent = audience.accent
  const billingAud = BILLING_AUD[audience.key]

  const href = billingAud === 'individual' ? '/signup' : `/get-started?audience=${billingAud}`
  const label = billingAud === 'individual' ? 'Start now · ₹249/mo' : 'Choose your plan'

  const scrollToPricing = (e: React.MouseEvent) => {
    // Prefer sending owners to the plan picker; keep pricing anchor as a fallback.
    if (billingAud !== 'individual') return
    e.preventDefault()
    document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <section id="get-started" ref={ref} className="py-28 px-4">
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={inView ? { opacity: 1, y: 0 } : {}}
        transition={{ duration: 0.6 }}
        className="max-w-2xl mx-auto text-center rounded-3xl p-10 relative overflow-hidden"
        style={{ background: '#0b0b0b', border: '1px solid #1a1a1a' }}
      >
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ background: `radial-gradient(ellipse 70% 60% at 50% 0%, ${accent}22 0%, transparent 70%)` }}
        />
        <div className="relative z-10">
          <h2 className="font-syne font-black text-3xl md:text-4xl text-white mb-3">Ready to get started?</h2>
          <p className="text-white/50 mb-8 max-w-lg mx-auto">
            {billingAud === 'individual'
              ? 'Create your account and get your personalised plan in under a minute.'
              : 'Pick the plan that fits your size and set up your account online — no waiting.'}
          </p>
          <a
            href={href}
            className="inline-flex items-center gap-2 px-8 py-4 rounded-full font-bold text-black text-base"
            style={{ background: `linear-gradient(135deg, ${accent}, #22D3EE)`, boxShadow: `0 0 40px ${accent}55` }}
          >
            {label} →
          </a>
        </div>
      </motion.div>
    </section>
  )
}

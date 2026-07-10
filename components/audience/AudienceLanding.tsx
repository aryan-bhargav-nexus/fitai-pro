'use client'

import { motion, useInView } from 'framer-motion'
import { useRef } from 'react'
import dynamic from 'next/dynamic'
import type { Audience } from '@/lib/audiences'
import AudienceNav from './AudienceNav'
import AudienceCTA from './AudienceCTA'
import PricingTiers from './PricingTiers'
import ProductDemo from '@/components/landing/ProductDemo'
import WhyVytal from '@/components/landing/WhyVytal'
import GoalFeasibility from '@/components/landing/GoalFeasibility'
import Comparison from '@/components/landing/Comparison'
import FoundingPartner from '@/components/landing/FoundingPartner'
import Footer from '@/components/landing/Footer'
import { paymentsEnabledFor, isDemoAudience, whatsappDemoHref, type PlanAudience } from '@/lib/billing/plans'

const BILLING_AUD: Record<string, PlanAudience> = {
  gyms: 'gym', trainers: 'trainer', academies: 'academy', individuals: 'individual',
}

const DNAHelix = dynamic(() => import('@/components/landing/DNAHelix'), {
  ssr: false,
  loading: () => <div className="absolute inset-0 bg-black" />,
})

function Section({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-80px' })
  return (
    <motion.div ref={ref} initial={{ opacity: 0, y: 30 }} animate={inView ? { opacity: 1, y: 0 } : {}} transition={{ duration: 0.6 }} className={className}>
      {children}
    </motion.div>
  )
}

export default function AudienceLanding({ audience }: { audience: Audience }) {
  const accent = audience.accent
  const words = audience.heroTitle.split(' ')
  const paid = paymentsEnabledFor(BILLING_AUD[audience.key])
  const demo = isDemoAudience(BILLING_AUD[audience.key])
  const ctaLabel = paid ? 'Get Started' : demo ? 'Book a Demo' : audience.ctaLabel

  const isBusiness = audience.key !== 'individuals'

  const scrollToStart = () => {
    if (demo) { window.open(whatsappDemoHref(), '_blank', 'noopener'); return }
    document.getElementById(paid ? 'pricing' : 'get-started')?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <main className="bg-black">
      <AudienceNav active={audience.key} />

      {/* HERO */}
      <section className="relative w-full min-h-screen flex flex-col items-center justify-center overflow-hidden px-4">
        <DNAHelix />
        <div className="absolute inset-0" style={{ background: `radial-gradient(ellipse 80% 60% at 50% 45%, ${accent}14 0%, transparent 70%)` }} />
        <div className="absolute inset-0" style={{ background: 'linear-gradient(to bottom, rgba(0,0,0,0.4) 0%, rgba(0,0,0,0) 40%, rgba(0,0,0,0.7) 100%)' }} />

        <div className="relative z-10 flex flex-col items-center text-center max-w-4xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.15 }}
            className="mb-6 px-4 py-2 rounded-full text-sm font-medium"
            style={{ background: `${accent}1f`, border: `1px solid ${accent}55`, color: accent }}
          >
            {audience.badge}
          </motion.div>

          <h1 className="font-syne font-black text-[2rem] sm:text-5xl md:text-6xl lg:text-7xl leading-[1.05] mb-6 flex flex-wrap justify-center gap-x-3 gap-y-1">
            {words.map((w, i) => (
              <motion.span
                key={i}
                initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.3 + i * 0.07 }}
                style={{
                  background: i % 3 === 2 ? `linear-gradient(135deg, ${accent}, #ffffff)` : 'linear-gradient(135deg, #ffffff 0%, #3B82F6 120%)',
                  WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text',
                }}
              >
                {w}
              </motion.span>
            ))}
          </h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.8 }}
            className="text-white/60 text-base sm:text-lg max-w-2xl leading-relaxed mb-9"
          >
            {audience.heroSubtitle}
          </motion.p>

          <motion.button
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 1 }}
            onClick={scrollToStart}
            className="px-8 py-4 rounded-full font-semibold text-black text-base"
            style={{ background: `linear-gradient(135deg, ${accent}, #22D3EE)`, boxShadow: `0 0 36px ${accent}55` }}
          >
            {ctaLabel} →
          </motion.button>
        </div>
      </section>

      {/* PAIN POINTS */}
      <section className="py-24 px-4">
        <div className="max-w-6xl mx-auto">
          <Section className="text-center mb-14">
            <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: accent }}>The problem</div>
            <h2 className="font-syne font-black text-3xl md:text-5xl text-white">Why the old way falls short</h2>
          </Section>
          <div className="grid md:grid-cols-3 gap-5">
            {audience.pains.map((p, i) => (
              <Section key={i}>
                <div className="rounded-2xl p-7 h-full" style={{ background: '#0d0d0d', border: '1px solid #1a1a1a' }}>
                  <div className="font-syne font-bold text-xl text-white mb-2">{p.title}</div>
                  <p className="text-white/50 text-sm leading-relaxed">{p.desc}</p>
                </div>
              </Section>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section className="py-24 px-4" style={{ background: '#060606' }}>
        <div className="max-w-6xl mx-auto">
          <Section className="text-center mb-14">
            <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: accent }}>What you get</div>
            <h2 className="font-syne font-black text-3xl md:text-5xl text-white">Everything, tailored to you</h2>
          </Section>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {audience.features.map((f, i) => (
              <Section key={i}>
                <div className="rounded-2xl p-6 h-full transition-colors" style={{ background: '#0d0d0d', border: '1px solid #1a1a1a' }}>
                  <div className="text-2xl mb-3">{f.icon}</div>
                  <div className="font-syne font-bold text-white mb-1">{f.title}</div>
                  <p className="text-white/50 text-sm leading-relaxed">{f.desc}</p>
                </div>
              </Section>
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="py-24 px-4">
        <div className="max-w-5xl mx-auto">
          <Section className="text-center mb-14">
            <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: accent }}>How it works</div>
            <h2 className="font-syne font-black text-3xl md:text-5xl text-white">From zero to a plan in minutes</h2>
          </Section>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {audience.steps.map((s, i) => (
              <Section key={i}>
                <div className="rounded-2xl p-6 h-full" style={{ background: '#0d0d0d', border: '1px solid #1a1a1a' }}>
                  <div className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-black mb-4" style={{ background: `linear-gradient(135deg, ${accent}, #22D3EE)` }}>{i + 1}</div>
                  <div className="font-syne font-bold text-white mb-1">{s.title}</div>
                  <p className="text-white/50 text-sm leading-relaxed">{s.desc}</p>
                </div>
              </Section>
            ))}
          </div>
        </div>
      </section>

      <ProductDemo />
      <WhyVytal />
      <GoalFeasibility />
      {isBusiness && <Comparison />}

      <PricingTiers audience={audience} />
      <AudienceCTA audience={audience} />

      {isBusiness && <FoundingPartner />}

      <Footer />
    </main>
  )
}

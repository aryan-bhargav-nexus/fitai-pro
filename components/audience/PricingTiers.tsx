'use client'

import { motion, useInView } from 'framer-motion'
import { useRef } from 'react'
import type { Audience } from '@/lib/audiences'
import { plansForAudience, paymentsEnabledFor, isDemoAudience, whatsappDemoHref, type PlanAudience } from '@/lib/billing/plans'

const inr = (n: number) => '₹' + n.toLocaleString('en-IN')

const BILLING_AUD: Record<string, PlanAudience> = {
  gyms: 'gym', trainers: 'trainer', academies: 'academy', individuals: 'individual',
}

export default function PricingTiers({ audience }: { audience: Audience }) {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-80px' })
  const accent = audience.accent
  const plans = audience.plans

  const billingAud = BILLING_AUD[audience.key]
  const paid = paymentsEnabledFor(billingAud)
  const demo = isDemoAudience(billingAud)
  const billingPlans = plansForAudience(billingAud)

  // Individuals → tiered /signup; org owners → /get-started with the right tier.
  const checkoutHref = (price: number) => {
    const bp = billingPlans.find(b => b.priceInr === price)
    if (billingAud === 'individual') return `/signup?tier=${bp?.key || 'individual_solo'}`
    return `/get-started?audience=${billingAud}${bp ? `&tier=${bp.key}` : ''}`
  }
  const goToWaitlist = () => document.getElementById('get-started')?.scrollIntoView({ behavior: 'smooth' })

  const hasPerPlanFeatures = plans.some(p => p.features && p.features.length)
  const includes = audience.key === 'individuals'
    ? ['AI workout & nutrition plan', 'Body-composition-driven personalisation', 'Goal feasibility check', '24/7 AI assistant chat']
    : ['AI workout & nutrition plans', 'Body composition analysis & progress tracking', 'Owner dashboard & auto reports', '24/7 AI assistant for everyone']

  const grid =
    plans.length === 1
      ? 'max-w-sm mx-auto'
      : plans.length >= 4
        ? 'grid sm:grid-cols-2 lg:grid-cols-4 gap-4'
        : 'grid sm:grid-cols-3 gap-4 max-w-4xl mx-auto'

  return (
    <section id="pricing" ref={ref} className="py-24 px-4" style={{ background: '#060606' }}>
      <div className="max-w-6xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6 }}
          className="text-center mb-14"
        >
          <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: accent }}>Pricing</div>
          <h2 className="font-syne font-black text-3xl md:text-5xl text-white mb-3">Simple, transparent pricing</h2>
          <p className="text-white/50 max-w-xl mx-auto">
            {audience.key === 'individuals'
              ? 'Pick the plan that matches how serious you are. Cancel anytime.'
              : 'Pick the tier that fits your size today — upgrade the moment you outgrow it.'}
          </p>
          {audience.key === 'individuals' && (
            <a href="/try" className="inline-block mt-4 text-sm font-semibold" style={{ color: accent }}>
              Not ready to commit? Try your first scan free →
            </a>
          )}
        </motion.div>

        <div className={grid}>
          {plans.map((plan, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 24 }}
              animate={inView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.5, delay: i * 0.08 }}
              className="rounded-2xl p-7 h-full relative flex flex-col"
              style={{
                background: plan.highlight ? `${accent}12` : '#0d0d0d',
                border: `1px solid ${plan.highlight ? `${accent}99` : '#1a1a1a'}`,
                boxShadow: plan.highlight ? `0 0 40px ${accent}22` : 'none',
              }}
            >
              {plan.highlight && (
                <div
                  className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full text-[11px] font-bold text-black whitespace-nowrap"
                  style={{ background: `linear-gradient(135deg, ${accent}, #22D3EE)` }}
                >
                  Most popular
                </div>
              )}

              <div className="text-white/60 text-sm font-medium mb-3">{plan.title}</div>
              <div className="flex items-baseline gap-1 mb-1">
                <span className="font-syne font-black text-4xl text-white">{inr(plan.price)}</span>
                <span className="text-white/40 text-sm">/mo</span>
              </div>
              {plan.note && <p className="text-white/40 text-sm mt-2 leading-relaxed">{plan.note}</p>}

              {plan.features && plan.features.length > 0 && (
                <ul className="mt-5 space-y-2 flex-1">
                  {plan.features.map((f, fi) => (
                    <li key={fi} className="flex items-start gap-2 text-white/70 text-sm">
                      <span style={{ color: accent }} className="mt-0.5">✓</span>
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              )}

              {paid ? (
                <a
                  href={checkoutHref(plan.price)}
                  className="w-full mt-6 py-3 rounded-xl font-semibold text-sm transition-all text-center"
                  style={
                    plan.highlight
                      ? { background: `linear-gradient(135deg, ${accent}, #22D3EE)`, color: '#000' }
                      : { background: 'transparent', color: '#fff', border: '1px solid #2a2a2a' }
                  }
                >
                  Get {plan.title} →
                </a>
              ) : demo ? (
                <a
                  href={whatsappDemoHref()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full mt-6 py-3 rounded-xl font-semibold text-sm transition-all text-center"
                  style={
                    plan.highlight
                      ? { background: `linear-gradient(135deg, ${accent}, #22D3EE)`, color: '#000' }
                      : { background: 'transparent', color: '#fff', border: '1px solid #2a2a2a' }
                  }
                >
                  Book a Demo →
                </a>
              ) : (
                <button
                  onClick={goToWaitlist}
                  className="w-full mt-6 py-3 rounded-xl font-semibold text-sm transition-all text-center"
                  style={
                    plan.highlight
                      ? { background: `linear-gradient(135deg, ${accent}, #22D3EE)`, color: '#000' }
                      : { background: 'transparent', color: '#fff', border: '1px solid #2a2a2a' }
                  }
                >
                  Join Waitlist
                </button>
              )}
            </motion.div>
          ))}
        </div>

        {!hasPerPlanFeatures && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={inView ? { opacity: 1 } : {}}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="mt-12 text-center"
          >
            <div className="text-xs font-bold uppercase tracking-widest mb-4 text-white/40">Every plan includes</div>
            <div className="flex flex-wrap justify-center gap-x-6 gap-y-2">
              {includes.map((f, i) => (
                <span key={i} className="text-white/60 text-sm flex items-center gap-2">
                  <span style={{ color: accent }}>✓</span> {f}
                </span>
              ))}
            </div>
          </motion.div>
        )}

        <p className="text-white/25 text-xs mt-10 text-center">Prices in ₹ per month, exclusive of taxes.</p>
      </div>
    </section>
  )
}

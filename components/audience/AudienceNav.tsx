'use client'

import Link from 'next/link'
import { motion } from 'framer-motion'
import { audienceList, type AudienceKey } from '@/lib/audiences'
import { paymentsEnabledFor, isDemoAudience, whatsappDemoHref, type PlanAudience } from '@/lib/billing/plans'

const BILLING_AUD: Record<string, PlanAudience> = {
  gyms: 'gym', trainers: 'trainer', academies: 'academy', individuals: 'individual',
}

export default function AudienceNav({ active }: { active?: AudienceKey }) {
  const current = audienceList.find(a => a.key === active)
  const accent = current?.accent || '#3B82F6'
  const billingAud = current ? BILLING_AUD[current.key] : undefined
  const paid = billingAud ? paymentsEnabledFor(billingAud) : false
  const demo = billingAud ? isDemoAudience(billingAud) : false
  const ctaLabel = paid ? 'Get Started' : demo ? 'Book a Demo' : (current?.ctaLabel || 'Join Waitlist')

  const scrollToStart = () => {
    if (demo) { window.open(whatsappDemoHref(), '_blank', 'noopener'); return }
    document.getElementById(paid ? 'pricing' : 'get-started')?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <motion.nav
      initial={{ opacity: 0, y: -16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="fixed top-0 left-0 right-0 z-50 px-3 sm:px-6 py-3"
      style={{ background: 'rgba(0,0,0,0.72)', backdropFilter: 'blur(18px)', borderBottom: '1px solid rgba(255,255,255,0.06)' }}
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
        <Link
          href="/"
          className="font-syne font-black text-2xl sm:text-3xl shrink-0"
          style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}
        >
          Vytal
        </Link>

        {/* Audience toggle */}
        <div
          className="flex items-center gap-1 p-1 rounded-full overflow-x-auto no-scrollbar min-w-0"
          style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)' }}
        >
          {audienceList.map(a => {
            const isActive = a.key === active
            return (
              <Link
                key={a.key}
                href={a.path}
                className="px-3 sm:px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap transition-all duration-200"
                style={{
                  background: isActive ? a.accent : 'transparent',
                  color: isActive ? '#000' : 'rgba(255,255,255,0.55)',
                }}
              >
                {a.label}
              </Link>
            )
          })}
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <Link href="/login" className="text-xs sm:text-sm text-white/60 hover:text-white transition-colors whitespace-nowrap">
            Login
          </Link>
          <button
            onClick={scrollToStart}
            className="px-3 sm:px-4 py-2 rounded-full text-xs sm:text-sm font-semibold text-black transition-all duration-200"
            style={{ background: `linear-gradient(135deg, ${accent}, #22D3EE)` }}
          >
            {ctaLabel}
          </button>
        </div>
      </div>
    </motion.nav>
  )
}

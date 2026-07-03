'use client'

import Link from 'next/link'
import { motion } from 'framer-motion'
import { audienceList, type AudienceKey } from '@/lib/audiences'

export default function AudienceNav({ active }: { active?: AudienceKey }) {
  const current = audienceList.find(a => a.key === active)
  const accent = current?.accent || '#C9A84C'

  const scrollToStart = () => {
    document.getElementById('get-started')?.scrollIntoView({ behavior: 'smooth' })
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
        <Link href="/" className="flex flex-col leading-none shrink-0">
          <span
            className="font-syne font-black text-base sm:text-lg"
            style={{ background: 'linear-gradient(135deg, #C9A84C, #E8C97A)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}
          >
            FitAI Pro
          </span>
          <span className="text-white/25 text-[9px] tracking-wide hidden sm:block">by Nexus Intelligence</span>
        </Link>

        {/* Audience toggle */}
        <div
          className="flex items-center gap-1 p-1 rounded-full overflow-x-auto no-scrollbar"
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
          <Link href="/login" className="text-xs sm:text-sm text-white/60 hover:text-white transition-colors hidden sm:block">
            Login
          </Link>
          <button
            onClick={scrollToStart}
            className="px-3 sm:px-4 py-2 rounded-full text-xs sm:text-sm font-semibold text-black transition-all duration-200"
            style={{ background: `linear-gradient(135deg, ${accent}, #E8C97A)` }}
          >
            {current?.ctaLabel || 'Get Started'}
          </button>
        </div>
      </div>
    </motion.nav>
  )
}

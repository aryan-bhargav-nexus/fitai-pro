'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import Wordmark from '@/components/home-story/shared/Wordmark'
import { INDIVIDUAL_COLORS } from './palette'

// Vytal Individual's own marketing nav — deliberately not HomeNav (Phase 1
// audit finding: HomeNav's "For Gyms" anchors and "Book a Demo" CTA were
// rendering, unmodified, at the top of this page). No gym anchors, no Book
// Demo, no gym-specific copy — just the shared Vytal wordmark, a way to sign
// in, and the one intentional link back to the B2B product.
const focusRing = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#10B981] rounded'

export default function IndividualNav() {
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header
      className="fixed top-0 left-0 right-0 z-50 transition-colors duration-300"
      style={{
        background: scrolled ? 'rgba(7,16,24,0.85)' : 'transparent',
        backdropFilter: scrolled ? 'blur(18px)' : 'none',
        borderBottom: scrolled ? `1px solid ${INDIVIDUAL_COLORS.cardBorder}` : '1px solid transparent',
      }}
    >
      <nav className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between" aria-label="Primary">
        <Wordmark size="sm" />

        <div className="flex items-center gap-3 sm:gap-6">
          <Link href="/gyms" className={`hidden sm:inline text-sm text-white/35 hover:text-white/60 transition-colors ${focusRing}`}>
            For Gyms &amp; Trainers
          </Link>
          <Link href="/individual/login" className={`text-sm text-white/60 hover:text-white transition-colors ${focusRing}`}>
            Login
          </Link>
          <Link
            href="#waitlist"
            className="px-4 py-2 rounded-full text-sm font-semibold text-black transition-opacity hover:opacity-90"
            style={{ background: INDIVIDUAL_COLORS.gradient }}
          >
            Join Waitlist
          </Link>
        </div>
      </nav>
    </header>
  )
}

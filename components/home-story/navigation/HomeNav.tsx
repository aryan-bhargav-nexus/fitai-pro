'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import Wordmark from '../shared/Wordmark'

// Website Phase 9 — swapped from the temporary '/gyms#founding-partner'
// (the old landing page's qualification form, Website Phase 1, Part 15) to
// the new site's own dedicated Book a Demo route, resolving the
// Founder-reported issue of new-site CTAs sending visitors back into the
// old landing-page experience.
export const BOOK_DEMO_HREF = '/book-demo'

// Absolute paths, not bare `#fragment`s (Website Phase 9 nav audit): these
// links also render on /book-demo (via the shared HomeNav), where a bare
// `#trust` would try to scroll within that page and silently find nothing.
// Website Phase 10 production switch: repointed from `/home-preview#...` to
// the real production URLs now that the new site lives at `/`.
// Homepage gateway restructure — this section content moved from `/` to
// `/gyms` (HomeStoryExperience now renders there), so these in-page anchors
// must point at `/gyms#...`, not `/#...`. HomeNav is also rendered
// standalone on /book-demo and /individual, so this fix applies there too.
const NAV_LINKS = [
  { label: 'How It Works', href: '/gyms#member-experience' },
  { label: 'Intelligence', href: '/gyms#intelligence-resolution' },
  { label: 'For Gyms', href: '/gyms#what-changes' },
  { label: 'Platform', href: '/gyms#features' },
]

const focusRing = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3B82F6] rounded'

export default function HomeNav() {
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const reduceMotion = useReducedMotion()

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
        background: scrolled ? 'rgba(0,0,0,0.75)' : 'transparent',
        backdropFilter: scrolled ? 'blur(18px)' : 'none',
        borderBottom: scrolled ? '1px solid rgba(255,255,255,0.06)' : '1px solid transparent',
      }}
    >
      <nav className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between" aria-label="Primary">
        <Wordmark size="sm" />

        <div className="hidden md:flex items-center gap-8">
          {NAV_LINKS.map(l => (
            <Link key={l.href} href={l.href} className={`text-sm text-white/60 hover:text-white transition-colors ${focusRing}`}>
              {l.label}
            </Link>
          ))}
          <Link
            href="/trainers"
            className={`text-sm text-white/35 hover:text-white/60 transition-colors ${focusRing}`}
          >
            Personal Trainers
          </Link>
          <Link
            href="/individual"
            className={`text-sm text-white/35 hover:text-white/60 transition-colors flex items-center gap-1.5 ${focusRing}`}
          >
            Individuals
            <span
              className="text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-full"
              style={{ background: 'rgba(16,185,129,0.1)', color: '#10B981', border: '1px solid rgba(16,185,129,0.25)' }}
            >
              Beta
            </span>
          </Link>
          <Link href="/login" className={`text-sm text-white/60 hover:text-white transition-colors ${focusRing}`}>
            Login
          </Link>
          <Link
            href={BOOK_DEMO_HREF}
            className="px-4 py-2 rounded-full text-sm font-semibold text-black transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)' }}
          >
            Book a Demo
          </Link>
        </div>

        <div className="flex md:hidden items-center gap-2">
          {/* The primary CTA stays visible in the collapsed bar itself —
              never hidden behind the hamburger (Part 14). */}
          <Link
            href={BOOK_DEMO_HREF}
            className="px-3.5 py-2 rounded-full text-xs font-semibold text-black"
            style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)' }}
          >
            Book a Demo
          </Link>
          <button
            type="button"
            onClick={() => setMenuOpen(o => !o)}
            aria-expanded={menuOpen}
            aria-controls="home-nav-mobile-menu"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            className="w-9 h-9 rounded-full flex items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B82F6]"
            style={{ border: '1px solid #1a1a1a' }}
          >
            <span aria-hidden="true">{menuOpen ? '✕' : '☰'}</span>
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            id="home-nav-mobile-menu"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
            animate={reduceMotion ? { opacity: 1 } : { opacity: 1, height: 'auto' }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={{ duration: reduceMotion ? 0.15 : 0.25 }}
            className="md:hidden overflow-hidden"
            style={{ background: 'rgba(0,0,0,0.95)', borderBottom: '1px solid #1a1a1a' }}
          >
            <div className="px-4 sm:px-6 py-4 flex flex-col gap-4">
              {NAV_LINKS.map(l => (
                <Link key={l.href} href={l.href} onClick={() => setMenuOpen(false)} className="text-white/70 text-sm">
                  {l.label}
                </Link>
              ))}
              <Link href="/login" onClick={() => setMenuOpen(false)} className="text-white/70 text-sm">Login</Link>
              <Link href="/trainers" onClick={() => setMenuOpen(false)} className="text-white/40 text-sm">Personal Trainers</Link>
              <Link href="/individual" onClick={() => setMenuOpen(false)} className="text-white/40 text-sm flex items-center gap-1.5">
                Individuals
                <span
                  className="text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-full"
                  style={{ background: 'rgba(16,185,129,0.1)', color: '#10B981', border: '1px solid rgba(16,185,129,0.25)' }}
                >
                  Beta
                </span>
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}

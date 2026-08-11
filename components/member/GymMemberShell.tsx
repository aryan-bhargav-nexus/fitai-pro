'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Home, Dumbbell, Utensils, TrendingUp, Search } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { trackLogoutAndRedirect } from '@/lib/analytics/client'
import MemberNavigation, { type MemberNavItem } from './MemberNavigation'
import AIChatProvider from './AIChatProvider'
import { resolveTokens } from '@/lib/design/memberTokens'
import CommandPalette, { type CommandPaletteItem } from '@/components/ui/CommandPalette'

// Phase 4B Part 5/6 — Vytal Gym's own routed application shell, built to
// the same standard as IndividualShell (desktop sidebar + mobile bottom
// tab bar, real routes, real icons) instead of the single flat
// client-state tab bar it replaces. Four primary destinations only — Home,
// Training, Nutrition, Progress — no admin/attendance clutter in primary
// nav (Part 5: "not an admin menu"); attendance/check-in surfaces on Home
// and Progress instead. VYRA (Part 17: renamed from "AI Trainer", same
// read/advise-only capability) is a persistent floating entry point here,
// mirroring VyraFloatingButton's placement in IndividualShell, not a 6th tab.
const GYM_NAV: MemberNavItem[] = [
  { href: '/member-dashboard', label: 'Home', icon: Home },
  { href: '/member-dashboard/training', label: 'Training', icon: Dumbbell },
  { href: '/member-dashboard/nutrition', label: 'Nutrition', icon: Utensils },
  { href: '/member-dashboard/progress', label: 'Progress', icon: TrendingUp },
]

interface GymMemberShellProps {
  name: string
  userId: string
  gymName?: string | null
  hasPlans: boolean
  children: React.ReactNode
}

export default function GymMemberShell({ name, userId, gymName, hasPlans, children }: GymMemberShellProps) {
  const tokens = resolveTokens('gym')
  const firstName = (name || 'there').split(' ')[0]
  const [paletteOpen, setPaletteOpen] = useState(false)

  const handleSignOut = async () => {
    const supabase = createClient()
    try { await supabase.auth.signOut({ scope: 'global' }) } catch {}
    trackLogoutAndRedirect()
  }

  // Vytal OS §18 — Search/Command Palette is mounted once at the shell
  // level, same as GymShell, so the member portal gets the same ⌘K entry
  // point rather than a second, bespoke search UI.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const paletteItems: CommandPaletteItem[] = [
    ...GYM_NAV.map((item): CommandPaletteItem => ({
      id: `nav-${item.href}`,
      label: `Go to ${item.label}`,
      onSelect: () => { window.location.href = item.href },
    })),
    { id: 'shell-profile', label: 'Go to profile', onSelect: () => { window.location.href = '/profile' } },
    { id: 'shell-sign-out', label: 'Sign out', onSelect: handleSignOut },
  ]

  // AIChat's own internal floating button IS the VYRA entry point (Part 17/
  // 18) — no separate trigger component needed, same as the pre-existing
  // dashboard. Only mounted once a plan exists to ask about, matching prior
  // behavior (`{plans && <AIChat .../>}` on the old flat dashboard).
  const shell = (
      <div className="min-h-screen flex" style={{ background: tokens.background }}>
        {/* Vytal OS Milestone 1 (§6/§27) — skip-link, mirrors IndividualShell. */}
        <a
          href="#main-content"
          className="skip-link"
          style={{ background: tokens.accentGradient, color: '#000' }}
        >
          Skip to content
        </a>
        {/* Desktop sidebar */}
        <aside className="hidden md:flex md:flex-col md:w-60 shrink-0 px-4 py-6" style={{ borderRight: `1px solid ${tokens.border}` }}>
          <Link href="/member-dashboard" className="px-2 mb-1 block">
            <span className="font-syne font-black text-xl" style={{ background: tokens.accentGradient, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              Vytal
            </span>
          </Link>
          {gymName && <p className="px-2 mb-2 text-[11px] text-white/35 truncate">{gymName}</p>}
          {!gymName && <div className="mb-2" />}

          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="flex items-center gap-2 px-3 py-2 mb-5 rounded-xl text-xs transition-colors"
            style={{ color: tokens.textMuted, border: `1px solid ${tokens.border}` }}
            aria-label="Search"
          >
            <Search className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="flex-1 text-left">Search</span>
            <span className="text-[10px] opacity-60">⌘K</span>
          </button>

          <MemberNavigation items={GYM_NAV} context="gym" variant="sidebar" />

          <div className="flex flex-col gap-1 pt-4 mt-auto" style={{ borderTop: `1px solid ${tokens.border}` }}>
            <Link href="/profile" className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors" style={{ color: tokens.textSecondary }}>
              <span className="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold text-black shrink-0" style={{ background: tokens.accentGradient }}>
                {firstName.charAt(0).toUpperCase()}
              </span>
              Profile
            </Link>
            <button type="button" onClick={handleSignOut} className="text-left px-3 py-2 text-xs transition-colors" style={{ color: tokens.textMuted }}>
              Sign out
            </button>
          </div>
        </aside>

        <div className="flex-1 flex flex-col min-w-0">
          {/* Mobile top bar */}
          <header
            className="md:hidden flex items-center justify-between px-4 py-3.5 sticky top-0 z-20"
            style={{ background: tokens.background, borderBottom: `1px solid ${tokens.border}` }}
          >
            <div className="leading-tight">
              <span className="font-syne font-black text-lg block" style={{ background: tokens.accentGradient, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                Vytal
              </span>
              {gymName && <span className="text-[10px] text-white/35 block -mt-0.5 truncate max-w-[160px]">{gymName}</span>}
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                aria-label="Search"
                className="w-8 h-8 rounded-full flex items-center justify-center"
                style={{ color: tokens.textSecondary }}
              >
                <Search className="w-4 h-4" aria-hidden="true" />
              </button>
              <Link href="/profile" aria-label="Profile" className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-black shrink-0" style={{ background: tokens.accentGradient }}>
                {firstName.charAt(0).toUpperCase()}
              </Link>
            </div>
          </header>

          <main id="main-content" className="flex-1 px-4 md:px-10 py-6 md:py-10 pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-10">
            <div className="max-w-3xl mx-auto">{children}</div>
          </main>

          <MemberNavigation items={GYM_NAV} context="gym" variant="bottom" />
        </div>

        <CommandPalette
          open={paletteOpen}
          onClose={() => setPaletteOpen(false)}
          items={paletteItems}
          context="gym"
          placeholder="Search your training, nutrition, progress…"
        />
      </div>
  )

  return hasPlans ? <AIChatProvider memberId={userId}>{shell}</AIChatProvider> : shell
}

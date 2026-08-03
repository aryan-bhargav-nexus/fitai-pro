'use client'

import Link from 'next/link'
import { Home, Dumbbell, Utensils, TrendingUp } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import MemberNavigation, { type MemberNavItem } from './MemberNavigation'
import AIChatProvider from './AIChatProvider'
import { resolveTokens } from '@/lib/design/memberTokens'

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

  const handleSignOut = async () => {
    const supabase = createClient()
    try { await supabase.auth.signOut({ scope: 'global' }) } catch {}
    window.location.href = '/auth/signout'
  }

  // AIChat's own internal floating button IS the VYRA entry point (Part 17/
  // 18) — no separate trigger component needed, same as the pre-existing
  // dashboard. Only mounted once a plan exists to ask about, matching prior
  // behavior (`{plans && <AIChat .../>}` on the old flat dashboard).
  const shell = (
      <div className="min-h-screen flex" style={{ background: tokens.background }}>
        {/* Vytal OS Milestone 1 (§6/§27) — skip-link, mirrors IndividualShell. */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:text-sm focus:font-medium"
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
          {gymName && <p className="px-2 mb-7 text-[11px] text-white/35 truncate">{gymName}</p>}
          {!gymName && <div className="mb-7" />}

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
            style={{ background: `${tokens.background}E6`, backdropFilter: 'blur(12px)', borderBottom: `1px solid ${tokens.border}` }}
          >
            <div className="leading-tight">
              <span className="font-syne font-black text-lg block" style={{ background: tokens.accentGradient, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                Vytal
              </span>
              {gymName && <span className="text-[10px] text-white/35 block -mt-0.5 truncate max-w-[160px]">{gymName}</span>}
            </div>
            <Link href="/profile" aria-label="Profile" className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-black shrink-0" style={{ background: tokens.accentGradient }}>
              {firstName.charAt(0).toUpperCase()}
            </Link>
          </header>

          <main id="main-content" className="flex-1 px-4 md:px-10 py-6 md:py-10 pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-10">
            <div className="max-w-3xl mx-auto">{children}</div>
          </main>

          <MemberNavigation items={GYM_NAV} context="gym" variant="bottom" />
        </div>
      </div>
  )

  return hasPlans ? <AIChatProvider memberId={userId}>{shell}</AIChatProvider> : shell
}

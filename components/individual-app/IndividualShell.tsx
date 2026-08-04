'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Home, Dumbbell, Utensils, TrendingUp, Sparkles, Search } from 'lucide-react'
import { resolveBrandTokens } from '@/lib/design/theme'
import VyraProvider from './VyraProvider'
import VyraFloatingButton from './VyraFloatingButton'
import PwaWalkthroughTrigger from './pwa/PwaWalkthroughTrigger'
import ProductTourProvider from './tour/ProductTourProvider'
import ProductSwitcher from '@/components/identity/ProductSwitcher'
import MemberNavigation from '@/components/member/MemberNavigation'
import CommandPalette, { type CommandPaletteItem } from '@/components/ui/CommandPalette'
import type { ContextLabel } from '@/lib/identity/multiProduct'

// Vytal Individual's own application shell — Phase 1 Part 5. Built from
// scratch: its own layout, its own nav, its own header, its own information
// hierarchy — not the Gym member portal restyled. Primary navigation follows
// Phase 0.3's Information Architecture exactly: five primary destinations
// (Home · Training · Nutrition · Progress · Insights) plus Profile as the
// persistent global entry point. The only intentional cross-product link is
// the subtle "For Gyms & Trainers" item — no Book Demo CTA, no gym-admin or
// trainer-admin link, no gym-member messaging anywhere in this shell.
// Phase 4A Step 10 — real icons (lucide-react, already an installed,
// previously-unused dependency) instead of Unicode glyphs, which render
// inconsistently across OS/browser font stacks and read as a placeholder.
const PRIMARY_NAV = [
  { href: '/individual/app', label: 'Home', icon: Home },
  { href: '/individual/app/training', label: 'Training', icon: Dumbbell },
  { href: '/individual/app/nutrition', label: 'Nutrition', icon: Utensils },
  { href: '/individual/app/progress', label: 'Progress', icon: TrendingUp },
  { href: '/individual/app/insights', label: 'Insights', icon: Sparkles },
]

interface IndividualShellProps {
  name: string
  email: string
  onboardingComplete: boolean
  /** Phase 6 Part 19 — true once subscription_status is webhook-confirmed 'trialing' or 'active'. Gates both walkthroughs' automatic first-run. */
  entitlementActive: boolean
  /** Phase 6.6 Part 8 — empty unless this identity has 2+ product contexts. */
  switcherOptions: ContextLabel[]
  currentProfileId: string
  children: React.ReactNode
}

export default function IndividualShell({ name, email, onboardingComplete, entitlementActive, switcherOptions, currentProfileId, children }: IndividualShellProps) {
  const pathname = usePathname()
  const isActive = (href: string) => (href === '/individual/app' ? pathname === href : pathname.startsWith(href))
  const firstName = (name || email || 'there').split(' ')[0]
  const tokens = resolveBrandTokens('individual')
  const [paletteOpen, setPaletteOpen] = useState(false)

  // Vytal OS §18 — Search/Command Palette, mounted once at the shell level,
  // same pattern as GymShell/GymMemberShell: one search surface, everywhere.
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
    ...PRIMARY_NAV.map((item): CommandPaletteItem => ({
      id: `nav-${item.href}`,
      label: `Go to ${item.label}`,
      onSelect: () => { window.location.href = item.href },
    })),
    { id: 'shell-profile', label: 'Go to profile', onSelect: () => { window.location.href = '/individual/app/profile' } },
  ]

  return (
    <VyraProvider>
    <ProductTourProvider entitlementActive={entitlementActive}>
    <div className="min-h-screen flex" style={{ background: tokens.background }}>
      {/* Vytal OS Milestone 1 (§6/§27) — skip-link: first focusable element,
          visually hidden until keyboard-focused, jumps past the sidebar/nav
          straight to <main id="main-content">. */}
      <a
        href="#main-content"
        className="skip-link"
        style={{ background: tokens.accentGradient, color: '#000' }}
      >
        Skip to content
      </a>
      {/* Desktop sidebar */}
      <aside
        className="hidden md:flex md:flex-col md:w-60 shrink-0 px-4 py-6"
        style={{ borderRight: `1px solid ${tokens.border}` }}
      >
        <Link href="/individual/app" className="px-2 mb-8">
          <span
            className="font-syne font-black text-xl"
            style={{ background: tokens.accentGradient, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}
          >
            Vytal Individual
          </span>
        </Link>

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

        <div className="flex-1">
          <MemberNavigation items={PRIMARY_NAV} context="individual" variant="sidebar" />
        </div>

        <div className="flex flex-col gap-1 pt-4" style={{ borderTop: `1px solid ${tokens.border}` }}>
          {switcherOptions.length > 1 && (
            <div className="px-0 pb-3">
              <ProductSwitcher options={switcherOptions} currentProfileId={currentProfileId} accent={tokens.accent} />
            </div>
          )}
          <Link
            href="/individual/app/profile"
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors"
            style={{ color: isActive('/individual/app/profile') ? tokens.textPrimary : tokens.textSecondary }}
          >
            <span
              className="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold text-black shrink-0"
              style={{ background: tokens.accentGradient }}
            >
              {firstName.charAt(0).toUpperCase()}
            </span>
            Profile
          </Link>
          <Link
            href="/gyms"
            className="px-3 py-2 text-xs transition-colors"
            style={{ color: tokens.textMuted }}
          >
            For Gyms &amp; Trainers →
          </Link>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile top bar */}
        <header
          className="md:hidden flex items-center justify-between px-4 py-3.5 sticky top-0 z-20"
          style={{ background: `${tokens.background}E6`, backdropFilter: 'blur(12px)', borderBottom: `1px solid ${tokens.border}` }}
        >
          <span
            className="font-syne font-black text-lg"
            style={{ background: tokens.accentGradient, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}
          >
            Vytal Individual
          </span>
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
            <Link
              href="/individual/app/profile"
              aria-label="Profile"
              className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-black"
              style={{ background: tokens.accentGradient }}
            >
              {firstName.charAt(0).toUpperCase()}
            </Link>
          </div>
        </header>

        <main id="main-content" className="flex-1 px-5 md:px-10 py-6 md:py-10 pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-10">{children}</main>

        {/* Mobile bottom nav — extra bottom padding clears the home
            indicator on notched phones instead of sitting flush behind it. */}
        <MemberNavigation items={PRIMARY_NAV} context="individual" variant="bottom" />
      </div>

      <VyraFloatingButton />
      <PwaWalkthroughTrigger onboardingComplete={onboardingComplete} entitlementActive={entitlementActive} />

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        items={paletteItems}
        context="individual"
        placeholder="Search your training, nutrition, progress…"
      />
    </div>
    </ProductTourProvider>
    </VyraProvider>
  )
}

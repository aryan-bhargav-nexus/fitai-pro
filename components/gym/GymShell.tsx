'use client'

import { useEffect, useState } from 'react'
import { LayoutDashboard, Users, ScanLine, Dumbbell, Settings, HelpCircle } from 'lucide-react'
import { resolveBrandTokens } from '@/lib/design/theme'
import Sidebar, { type SidebarNavItem } from '@/components/shell/Sidebar'
import WorkspaceHeader from '@/components/shell/WorkspaceHeader'
import CommandPalette, { type CommandPaletteItem } from '@/components/ui/CommandPalette'
import type { BreadcrumbItem } from '@/components/ui/Breadcrumb'

interface GymShellProps {
  gymName: string
  roleLabel: string
  userName: string
  onSignOut: () => void
  breadcrumbs?: BreadcrumbItem[]
  /** Page-supplied actions (e.g. "Go to Members", "Add member") — the
   *  palette never ships with placeholder/fake items, only real ones the
   *  calling page can actually perform right now. */
  commandItems?: CommandPaletteItem[]
  children: React.ReactNode
}

// Vytal V2 Milestone 3 — the gym owner/trainer dashboard's application
// shell, rebuilt around a persistent sidebar (reference design language)
// in place of the prior header-only layout. Sidebar destinations map to the
// dashboard's own client-state tabs (Attention/Members/Plan Review — see
// GymDashboardClient) and real routes; no invented navigation to
// non-existent pages.
export default function GymShell({ gymName, roleLabel, userName, onSignOut, breadcrumbs, commandItems = [], children }: GymShellProps) {
  const tokens = resolveBrandTokens('gym')
  const [paletteOpen, setPaletteOpen] = useState(false)
  const firstName = (userName || gymName || 'there').trim().split(' ')[0] || 'V'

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
    ...commandItems,
    { id: 'shell-profile', label: 'Go to profile', onSelect: () => { window.location.href = '/profile' } },
    { id: 'shell-sign-out', label: 'Sign out', onSelect: onSignOut },
  ]

  const navItems: SidebarNavItem[] = [
    { href: '/gym-dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/gym-dashboard?tab=members', label: 'Members', icon: Users },
    { href: '/gym-dashboard?tab=intelligence', label: 'Attention', icon: ScanLine },
    { href: '/gym-dashboard?tab=ai_queue', label: 'Plan Review', icon: Dumbbell },
  ]
  const secondaryNavItems: SidebarNavItem[] = [
    { href: '/profile', label: 'Settings', icon: Settings },
    { href: '/support', label: 'Help & Support', icon: HelpCircle },
  ]

  return (
    <div className="min-h-screen flex" style={{ background: tokens.background }}>
      {/* Skip-link, matching IndividualShell/GymMemberShell (§27). */}
      <a
        href="#main-content"
        className="skip-link"
        style={{ background: tokens.accentGradient, color: '#000' }}
      >
        Skip to content
      </a>

      <Sidebar
        context="gym"
        logoLabel="VYTAL"
        items={navItems}
        secondaryItems={secondaryNavItems}
        userName={userName || gymName}
        userSubtitle={roleLabel}
        userInitial={firstName.charAt(0).toUpperCase()}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <WorkspaceHeader
          context="gym"
          title={gymName}
          subtitle={roleLabel}
          breadcrumbs={breadcrumbs}
          onOpenSearch={() => setPaletteOpen(true)}
          showNotifications
          userInitial={firstName.charAt(0).toUpperCase()}
          userMenuItems={[
            { label: 'Profile', onSelect: () => { window.location.href = '/profile' } },
            { label: 'Sign out', tone: 'danger', onSelect: onSignOut },
          ]}
        />

        {/* Consistent content container (§6): max-w-7xl for this data-dense
            surface, one shared horizontal/vertical padding scale. */}
        <main id="main-content" className="flex-1 px-4 md:px-6 py-8">
          <div className="max-w-7xl mx-auto">{children}</div>
        </main>
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        items={paletteItems}
        context="gym"
        placeholder="Search members, jump to a section…"
      />
    </div>
  )
}

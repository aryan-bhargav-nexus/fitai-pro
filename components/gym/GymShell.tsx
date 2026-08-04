'use client'

import { useEffect, useState } from 'react'
import { resolveBrandTokens } from '@/lib/design/theme'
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

// Vytal OS Milestone 2 (docs/specs/vytal-os-specification.md §6, §18) —
// the gym owner/trainer dashboard's real application shell, replacing the
// header + max-width wrapper GymDashboardClient previously owned directly.
// No sidebar yet: today's Attention/Members/Plan Review sections are
// client-state tabs inside GymDashboardClient, not routes (that promotion
// is spec §33 Milestone 4/5) — a sidebar linking to non-existent routes
// would be exactly the "invented navigation" this spec warns against, so
// this shell is header + content only until those routes exist.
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

  return (
    <div className="min-h-screen" style={{ background: tokens.background }}>
      {/* Skip-link, matching IndividualShell/GymMemberShell (§27). */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:text-sm focus:font-medium"
        style={{ background: tokens.accentGradient, color: '#000' }}
      >
        Skip to content
      </a>

      <WorkspaceHeader
        context="gym"
        title={gymName}
        subtitle={roleLabel}
        breadcrumbs={breadcrumbs}
        onOpenSearch={() => setPaletteOpen(true)}
        userInitial={firstName.charAt(0).toUpperCase()}
        userMenuItems={[
          { label: 'Profile', onSelect: () => { window.location.href = '/profile' } },
          { label: 'Sign out', tone: 'danger', onSelect: onSignOut },
        ]}
      />

      {/* Consistent content container (§6): max-w-7xl for this data-dense
          surface, one shared horizontal/vertical padding scale. */}
      <main id="main-content" className="px-4 md:px-6 py-8">
        <div className="max-w-7xl mx-auto">{children}</div>
      </main>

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

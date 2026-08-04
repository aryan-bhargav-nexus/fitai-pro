'use client'

import { Search as SearchIcon } from 'lucide-react'
import { resolveBrandTokens, type BrandContext } from '@/lib/design/theme'
import ThemeToggle from '@/components/ui/ThemeToggle'
import DropdownMenu, { type DropdownMenuItem } from '@/components/ui/DropdownMenu'
import Breadcrumb, { type BreadcrumbItem } from '@/components/ui/Breadcrumb'
import NotificationBell from '@/components/shell/NotificationBell'

interface WorkspaceHeaderProps {
  context: BrandContext
  title: string
  subtitle?: string
  breadcrumbs?: BreadcrumbItem[]
  onOpenSearch?: () => void
  /** Milestone 6 (§19) — Notification Centre data (Intelligence signals,
   *  check-in requests) is gym-specific today; only shells with that data
   *  pass this true, so no shell ever renders a bell with invented content. */
  showNotifications?: boolean
  userInitial: string
  userMenuItems: DropdownMenuItem[]
}

// Vytal OS Milestone 2 (docs/specs/vytal-os-specification.md §6) — the one
// shared authenticated-shell header: page title/breadcrumb, a Command
// Palette trigger (real Ctrl/Cmd+K hint, wired by the calling shell — see
// GymShell), a Notification bell (Milestone 6, §19, gym-context shells
// only), ThemeToggle (existing, unchanged), and a user menu (existing
// DropdownMenu, unchanged).
export default function WorkspaceHeader({
  context,
  title,
  subtitle,
  breadcrumbs,
  onOpenSearch,
  showNotifications,
  userInitial,
  userMenuItems,
}: WorkspaceHeaderProps) {
  const tokens = resolveBrandTokens(context)

  return (
    <header
      className="sticky top-0 z-30 px-4 md:px-6 py-3.5"
      style={{ background: `${tokens.background}E6`, backdropFilter: 'blur(12px)', borderBottom: `1px solid ${tokens.border}` }}
    >
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          {breadcrumbs && breadcrumbs.length > 0 && (
            <Breadcrumb items={breadcrumbs} context={context} className="mb-0.5" />
          )}
          <div className="flex items-baseline gap-2 min-w-0">
            <h1 className="font-syne font-bold text-lg truncate" style={{ color: tokens.textPrimary }}>{title}</h1>
            {subtitle && (
              <span className="text-xs truncate" style={{ color: tokens.textMuted }}>{subtitle}</span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onOpenSearch && (
            <>
              <button
                type="button"
                onClick={onOpenSearch}
                aria-label="Search (Ctrl+K)"
                className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-input text-xs font-medium transition-colors hover:brightness-125 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
                style={{ background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}`, color: tokens.textMuted }}
              >
                <SearchIcon size={14} aria-hidden="true" />
                Search
                <kbd
                  className="px-1.5 py-0.5 rounded text-[10px] font-semibold"
                  style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}
                >
                  Ctrl K
                </kbd>
              </button>
              <button
                type="button"
                onClick={onOpenSearch}
                aria-label="Search"
                className="sm:hidden p-2 rounded-input focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
                style={{ color: tokens.textMuted }}
              >
                <SearchIcon size={18} aria-hidden="true" />
              </button>
            </>
          )}

          {showNotifications && <NotificationBell context={context} />}

          <ThemeToggle />

          <DropdownMenu
            context={context}
            align="end"
            trigger={
              <span
                className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-black"
                style={{ background: tokens.accentGradient }}
                aria-label="Account menu"
              >
                {userInitial}
              </span>
            }
            items={userMenuItems}
          />
        </div>
      </div>
    </header>
  )
}

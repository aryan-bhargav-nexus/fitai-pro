'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { LucideIcon } from 'lucide-react'
import { resolveBrandTokens, type BrandContext } from '@/lib/design/theme'
import { neutral } from '@/lib/design/primitives'
import { isNavItemActive } from '@/lib/member/nav'

export interface SidebarNavItem {
  href: string
  label: string
  icon: LucideIcon
  /** Optional trailing count badge (e.g. pending reviews). */
  badge?: number
}

interface SidebarProps {
  context: BrandContext
  logoLabel: string
  items: SidebarNavItem[]
  /** Secondary items rendered below a divider (Settings, Help & Support). */
  secondaryItems?: SidebarNavItem[]
  /** Bottom-pinned account card. */
  userName: string
  userSubtitle: string
  userInitial: string
}

// Vytal V2 Milestone 3 — the persistent icon+label sidebar every
// operator/admin-facing authenticated surface now shares (Gym operator
// dashboard, Global admin). Individual/Gym-member shells keep their own
// existing sidebar (built on MemberNavigation) since that pattern already
// matches this visual language; this is the equivalent primitive for the
// shells that were previously header-only (GymShell's own prior comment:
// sidebar deferred pending real routes — those routes now exist as of this
// milestone's nav items).
export default function Sidebar({ context, logoLabel, items, secondaryItems, userName, userSubtitle, userInitial }: SidebarProps) {
  const pathname = usePathname()
  const tokens = resolveBrandTokens(context)
  const rootHref = items[0]?.href ?? ''

  const renderItem = (item: SidebarNavItem) => {
    const active = isNavItemActive(item.href, pathname, rootHref)
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? 'page' : undefined}
        className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors"
        style={{ color: active ? tokens.textPrimary : tokens.textSecondary, background: active ? tokens.surfaceElevated : 'transparent' }}
      >
        <item.icon aria-hidden="true" size={18} style={{ opacity: active ? 1 : 0.75 }} />
        <span className="flex-1 truncate">{item.label}</span>
        {!!item.badge && (
          <span
            className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded-full"
            style={{ background: `${tokens.warning}26`, color: tokens.warning }}
          >
            {item.badge}
          </span>
        )}
      </Link>
    )
  }

  return (
    <aside
      className="hidden md:flex md:flex-col md:w-60 shrink-0 px-4 py-6"
      style={{ borderRight: `1px solid ${tokens.border}` }}
    >
      <div className="flex items-center gap-2 px-2 mb-8">
        {/* Brand kit LOGO mark — monochrome (white on transparent), never the
            accent color; blue is reserved for status/data, not the wordmark. */}
        <span
          className="w-6 h-6 rounded-md flex items-center justify-center text-xs font-black shrink-0"
          style={{ background: neutral[1000], color: neutral[0] }}
        >
          V
        </span>
        <span className="font-syne font-bold text-sm tracking-wide" style={{ color: tokens.textPrimary }}>{logoLabel}</span>
      </div>

      <nav className="flex-1 flex flex-col gap-1" aria-label="Primary">
        {items.map(renderItem)}
      </nav>

      {secondaryItems && secondaryItems.length > 0 && (
        <nav className="flex flex-col gap-1 pt-4 mt-4" style={{ borderTop: `1px solid ${tokens.border}` }} aria-label="Secondary">
          {secondaryItems.map(renderItem)}
        </nav>
      )}

      <div className="flex items-center gap-3 pt-4 mt-4 px-1" style={{ borderTop: `1px solid ${tokens.border}` }}>
        <span
          className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
          style={{ background: tokens.accentGradient }}
        >
          {userInitial}
        </span>
        <div className="min-w-0">
          <div className="text-sm font-medium truncate" style={{ color: tokens.textPrimary }}>{userName}</div>
          <div className="text-xs truncate" style={{ color: tokens.textMuted }}>{userSubtitle}</div>
        </div>
      </div>
    </aside>
  )
}

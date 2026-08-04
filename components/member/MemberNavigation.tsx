'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { LucideIcon } from 'lucide-react'
import { resolveTokens, type ThemeContext } from '@/lib/design/memberTokens'
import { isNavItemActive } from '@/lib/member/nav'

export interface MemberNavItem {
  href: string
  label: string
  icon: LucideIcon
}

interface MemberNavigationProps {
  items: MemberNavItem[]
  context?: ThemeContext
  variant: 'sidebar' | 'bottom'
}

// Phase 4B Part 5 — the ONE shared nav primitive for both Individual and
// Gym member shells (Part 37: MemberNavigation, not IndividualNav +
// GymNav). Each shell keeps its own surrounding chrome (sidebar wrapper,
// mobile header, VYRA/AI-trainer floating trigger, product switcher) —
// only the nav item list + active-state rendering lives here, in both a
// desktop "sidebar" variant and a mobile "bottom" tab-bar variant. Routes
// differ per product (passed in via `items`); the visual/interaction
// language does not.
export default function MemberNavigation({ items, context = 'individual', variant }: MemberNavigationProps) {
  const pathname = usePathname()
  const tokens = resolveTokens(context)
  const rootHref = items[0]?.href ?? ''

  if (variant === 'sidebar') {
    return (
      <nav className="flex flex-col gap-1" aria-label="Primary">
        {items.map(item => {
          const active = isNavItemActive(item.href, pathname, rootHref)
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors"
              style={{ color: active ? tokens.textPrimary : tokens.textSecondary, background: active ? `${tokens.accent}1F` : 'transparent' }}
            >
              <item.icon aria-hidden="true" size={18} style={{ opacity: 0.85 }} />
              {item.label}
            </Link>
          )
        })}
      </nav>
    )
  }

  return (
    <nav
      className="md:hidden fixed bottom-0 left-0 right-0 z-20 flex items-stretch"
      style={{ background: `${tokens.background}F2`, backdropFilter: 'blur(12px)', borderTop: `1px solid ${tokens.border}`, paddingBottom: 'env(safe-area-inset-bottom)' }}
      aria-label="Primary"
    >
      {items.map(item => {
        const active = isNavItemActive(item.href, pathname, rootHref)
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className="flex-1 flex flex-col items-center justify-center gap-1 py-2.5 min-h-[56px] text-[10px] font-medium"
            style={{ color: active ? tokens.textPrimary : tokens.textMuted }}
          >
            <item.icon aria-hidden="true" size={20} />
            <span className="truncate max-w-full px-1">{item.label}</span>
          </Link>
        )
      })}
    </nav>
  )
}

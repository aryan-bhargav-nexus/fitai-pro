'use client'

import Link from 'next/link'
import { Bell } from 'lucide-react'
import Popover from '@/components/ui/Popover'
import EmptyState from '@/components/ui/EmptyState'
import { resolveBrandTokens, type BrandContext } from '@/lib/design/theme'
import { useNotifications, type Notification } from '@/lib/notifications/useNotifications'

const PRIORITY_DOT: Record<string, string> = {
  urgent: 'rgb(var(--color-danger))',
  high: 'rgb(var(--color-warning))',
  medium: 'rgb(var(--color-accent))',
  low: 'rgb(var(--color-fg) / 0.4)',
  positive: 'rgb(var(--color-success))',
  none: 'rgb(var(--color-accent))',
}

function isToday(iso: string) {
  const d = new Date(iso)
  const now = new Date()
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()
}

// Vytal OS Milestone 6 (§19) — the Notification Centre: a bell in
// WorkspaceHeader with an unread-count badge, opening a Popover-based panel
// grouped Today/Earlier. Distinct from Toast.tsx (§ this section vs.
// existing toasts): notifications are for things that happened while the
// user wasn't looking and still matter when they return, toasts confirm an
// action just taken and then disappear. No new backend — see
// useNotifications' own doc comment.
export default function NotificationBell({ context = 'gym' }: { context?: BrandContext }) {
  const tokens = resolveBrandTokens(context)
  const { notifications, unreadCount, markRead, markAllRead } = useNotifications()

  const today = notifications.filter(n => isToday(n.createdAt))
  const earlier = notifications.filter(n => !isToday(n.createdAt))

  const renderItem = (n: Notification) => (
    <Link
      key={n.id}
      href={n.href}
      onClick={() => markRead(n.id)}
      className="flex items-start gap-2.5 px-2 py-2.5 rounded-lg transition-colors hover:brightness-125"
    >
      <span
        className="w-2 h-2 rounded-full mt-1.5 shrink-0"
        style={{ background: n.read ? 'transparent' : PRIORITY_DOT[n.priority] || PRIORITY_DOT.none }}
      />
      <span className="min-w-0">
        <span className="block text-xs leading-snug" style={{ color: n.read ? tokens.textMuted : tokens.textPrimary }}>
          {n.summary}
        </span>
        <span className="block text-[10px] mt-0.5" style={{ color: tokens.textMuted }}>
          {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </span>
      </span>
    </Link>
  )

  return (
    <Popover
      context={context}
      align="end"
      className="w-80 max-h-[70vh] overflow-y-auto"
      trigger={
        <span
          aria-label={`Notifications, ${unreadCount} unread`}
          className="relative w-8 h-8 rounded-full flex items-center justify-center"
          style={{ color: tokens.textSecondary }}
        >
          <Bell size={16} aria-hidden="true" />
          {unreadCount > 0 && (
            <span
              className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-bold flex items-center justify-center text-black"
              style={{ background: tokens.accentGradient }}
            >
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </span>
      }
    >
      <div role="region" aria-label="Notifications" className="min-w-[260px]">
        <div className="flex items-center justify-between px-2 pb-2 mb-1" style={{ borderBottom: `1px solid ${tokens.border}` }}>
          <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: tokens.textMuted }}>Notifications</span>
          {unreadCount > 0 && (
            <button onClick={markAllRead} className="text-xs font-medium" style={{ color: tokens.accent }}>
              Mark all read
            </button>
          )}
        </div>

        {notifications.length === 0 ? (
          <div className="py-6">
            <EmptyState
              context={context}
              icon={<Bell size={22} aria-hidden="true" />}
              title="You're all caught up"
              description="New signals and check-in requests will show up here."
            />
          </div>
        ) : (
          <div className="space-y-3">
            {today.length > 0 && (
              <div>
                <div className="px-2 text-[10px] font-semibold uppercase tracking-wider mb-1" style={{ color: tokens.textMuted }}>Today</div>
                {today.map(renderItem)}
              </div>
            )}
            {earlier.length > 0 && (
              <div>
                <div className="px-2 text-[10px] font-semibold uppercase tracking-wider mb-1" style={{ color: tokens.textMuted }}>Earlier</div>
                {earlier.map(renderItem)}
              </div>
            )}
          </div>
        )}
      </div>
    </Popover>
  )
}

'use client'

import { useCallback, useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { PriorityLevel } from '@/lib/intelligence/config'
import type { IntelligenceFeedResult } from '@/lib/intelligence/types'

export interface Notification {
  id: string
  type: 'signal' | 'checkin_request'
  priority: PriorityLevel | 'none'
  summary: string
  href: string
  read: boolean
  createdAt: string
}

const READ_KEY = 'vytal-notifications-read'

function loadReadIds(): Set<string> {
  if (typeof window === 'undefined') return new Set()
  try {
    const raw = window.localStorage.getItem(READ_KEY)
    return raw ? new Set(JSON.parse(raw) as string[]) : new Set()
  } catch {
    return new Set()
  }
}

function saveReadIds(ids: Set<string>) {
  try { window.localStorage.setItem(READ_KEY, JSON.stringify(Array.from(ids))) } catch { /* best-effort */ }
}

// Vytal OS Milestone 6 (§19) — the Notification Centre's data layer, built
// per the spec's explicit instruction: no new backend event bus. This
// derives notifications entirely from data Intelligence (§16) and
// PendingCheckins (§14) already fetch elsewhere, polling the same two
// endpoints those surfaces use. Read/unread state has no server column to
// live in yet, so it's tracked client-side (localStorage) — architected so
// a future real push/webhook backend with a real `read` column can swap in
// behind this same hook shape without a UI change (Engineering Notes, §19).
export function useNotifications(pollMs = 30000) {
  const supabase = createClient()
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const authHeaders = { Authorization: `Bearer ${session?.access_token ?? ''}` }

      const [feedRes, pendingRes] = await Promise.all([
        fetch('/api/intelligence/feed?priority=urgent', { headers: authHeaders }).catch(() => null),
        fetch('/api/attendance/pending', { headers: authHeaders }).catch(() => null),
      ])

      const readIds = loadReadIds()
      const items: Notification[] = []

      if (feedRes?.ok) {
        const feed = (await feedRes.json()) as IntelligenceFeedResult
        for (const item of feed.attention.filter(i => i.workflowStatus === 'unreviewed')) {
          const id = `signal:${item.workflowSignalId ?? item.memberId}`
          items.push({
            id,
            type: 'signal',
            priority: item.priorityLevel,
            summary: `${item.memberName}: ${item.primaryReason}`,
            href: `/gym-dashboard/members/${item.memberId}`,
            read: readIds.has(id),
            createdAt: item.lastChangedAt,
          })
        }
      }

      if (pendingRes?.ok) {
        const data = await pendingRes.json().catch(() => ({}))
        const pending = (data.pending || []) as { id: string; member_id: string; name: string; requested_at: string }[]
        for (const p of pending) {
          const id = `checkin:${p.id}`
          items.push({
            id,
            type: 'checkin_request',
            priority: 'none',
            summary: `${p.name} requested a check-in`,
            href: `/gym-dashboard/members/${p.member_id}`,
            read: readIds.has(id),
            createdAt: p.requested_at,
          })
        }
      }

      items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      setNotifications(items)
    } finally {
      setLoading(false)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    load()
    const t = setInterval(load, pollMs)
    return () => clearInterval(t)
  }, [load, pollMs])

  const markRead = useCallback((id: string) => {
    setNotifications(prev => {
      const readIds = loadReadIds()
      readIds.add(id)
      saveReadIds(readIds)
      return prev.map(n => (n.id === id ? { ...n, read: true } : n))
    })
  }, [])

  const markAllRead = useCallback(() => {
    setNotifications(prev => {
      const readIds = loadReadIds()
      prev.forEach(n => readIds.add(n.id))
      saveReadIds(readIds)
      return prev.map(n => ({ ...n, read: true }))
    })
  }, [])

  const unreadCount = notifications.filter(n => !n.read).length

  return { notifications, unreadCount, loading, markRead, markAllRead }
}

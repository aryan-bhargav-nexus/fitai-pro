'use client'

import { useEffect, useState } from 'react'
import { resolveBrandTokens } from '@/lib/design/theme'
import LoadingSpinner from '@/components/ui/LoadingSpinner'
import EmptyState from '@/components/ui/EmptyState'
import { User, Activity, ClipboardList, MapPin, PenLine, Target, Brain, MessageCircle, Dumbbell, Clock, type LucideIcon } from 'lucide-react'

interface TimelineEvent {
  id: string
  eventType: string
  domain: string
  description: string
  occurredAt: string
  actorType: string | null
}

const DOMAIN_ICON: Record<string, LucideIcon> = {
  lifecycle: User,
  body_composition: Activity,
  plan: ClipboardList,
  attendance: MapPin,
  checkin: PenLine,
  signal: Target,
  intelligence: Brain,
  memory: MessageCircle,
  workout: Dumbbell,
}

// Vytal OS Milestone 9 (§9 Future Expansion) — a real cross-domain timeline,
// reading the existing member_events table for the first time from a UI
// surface (see app/api/members/[id]/timeline/route.ts's own comment for the
// backend-reuse rationale). Read-only, no actions — a record, not a queue.
export default function MemberTimeline({ memberId }: { memberId: string }) {
  const tokens = resolveBrandTokens('gym')
  const [events, setEvents] = useState<TimelineEvent[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    fetch(`/api/members/${memberId}/timeline`)
      .then(res => res.json().then(data => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (cancelled) return
        if (!ok) { setError(data.error || 'Failed to load timeline'); return }
        setEvents(data.events || [])
      })
      .catch(() => { if (!cancelled) setError('Failed to load timeline') })
    return () => { cancelled = true }
  }, [memberId])

  if (error) {
    return <div className="py-12 text-center text-sm" style={{ color: tokens.danger }}>{error}</div>
  }

  if (!events) {
    return <div className="flex items-center justify-center py-16"><LoadingSpinner size={32} /></div>
  }

  if (events.length === 0) {
    return (
      <div className="py-8">
        <EmptyState
          context="gym"
          icon={<Clock size={32} />}
          title="No activity yet"
          description="Plan changes, check-ins, assessments and signals will appear here as they happen."
        />
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {events.map(e => {
        const Icon = DOMAIN_ICON[e.domain]
        return (
        <div key={e.id} className="flex items-start gap-3 rounded-xl p-3" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
          {Icon ? <Icon size={16} className="mt-0.5 shrink-0" style={{ color: tokens.textMuted }} aria-hidden="true" /> : <span className="w-4 shrink-0" aria-hidden="true" />}
          <div className="min-w-0 flex-1">
            <p className="text-sm" style={{ color: tokens.textPrimary }}>{e.description}</p>
            <p className="text-xs mt-0.5" style={{ color: tokens.textMuted }}>
              {new Date(e.occurredAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
              {e.actorType && e.actorType !== 'system' && ` · ${e.actorType}`}
            </p>
          </div>
        </div>
        )
      })}
    </div>
  )
}

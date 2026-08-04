'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import PendingCheckins from '@/components/gym/PendingCheckins'
import CoachTip from '@/components/ui/CoachTip'
import StatCard from '@/components/ui/StatCard'
import QuickActionModals from '@/components/gym/QuickActionModals'
import GymShell from '@/components/gym/GymShell'
import { getLabels } from '@/lib/audience-labels'
import { resolveBrandTokens } from '@/lib/design/theme'
import type { Profile } from '@/types'

interface MemberRow {
  id: string
  created_at: string
  plans: Array<{ id: string }>
  inbody_reports: Array<{ inbody_score: number | null }>
}

interface Props {
  ownerProfile: Pick<Profile, 'role' | 'gym_id' | 'name'>
  gymName: string
  audience?: string
  members: MemberRow[]
}

// Vytal V2 Milestone 3A — the Gym operator "Overview" page: the Dashboard
// destination in the sidebar is no longer a set of client-state tabs
// duplicating the sidebar's own navigation (Attention/Members/Plan Review
// are now real routes — see app/gym-dashboard/{attention,members,
// plan-review}/page.tsx). Overview keeps only what's genuinely an
// at-a-glance summary: KPI stats, the pending check-ins queue, and Quick
// Actions.
export default function OverviewClient({ ownerProfile, gymName, audience = 'gym', members }: Props) {
  const router = useRouter()
  const supabase = createClient()
  const L = getLabels(audience)
  const isOwner = ownerProfile.role === 'gym_owner'
  const tokens = resolveBrandTokens('gym')

  const [attentionCount, setAttentionCount] = useState<number | null>(null)

  useEffect(() => {
    (async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession()
        const res = await fetch('/api/adaptation?status=pending', { headers: { Authorization: `Bearer ${session?.access_token}` } })
        const data = await res.json()
        if (res.ok) setAttentionCount((data.requests || []).length)
      } catch { /* banner just doesn't show a count */ }
    })()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const now = new Date()
  const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  const thisMonthCount = members.filter(m => {
    const d = new Date(m.created_at)
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
  }).length
  const lastMonthCount = members.filter(m => {
    const d = new Date(m.created_at)
    return d.getMonth() === lastMonthDate.getMonth() && d.getFullYear() === lastMonthDate.getFullYear()
  }).length
  const thisMonthDelta = thisMonthCount - lastMonthCount

  const stats = {
    total: members.length,
    plansGenerated: members.filter(m => m.plans?.length > 0).length,
    thisMonth: thisMonthCount,
    avgScore: Math.round(
      (members.map(m => m.inbody_reports?.[0]?.inbody_score).filter((s): s is number => s != null) as number[])
        .reduce((a, b) => a + b, 0) /
      Math.max(members.filter(m => m.inbody_reports?.[0]?.inbody_score != null).length, 1)
    ),
  }

  const signOut = async () => {
    try { await supabase.auth.signOut({ scope: 'global' }) } catch {}
    window.location.href = '/auth/signout'
  }

  const commandItems = [
    { id: 'go-attention', label: '🎯 Go to Attention', onSelect: () => router.push('/gym-dashboard/attention') },
    { id: 'go-members', label: `👥 Go to ${L.members}`, onSelect: () => router.push('/gym-dashboard/members') },
    { id: 'go-plan-review', label: '🤖 Go to Plan Review', onSelect: () => router.push('/gym-dashboard/plan-review') },
  ]

  return (
    <GymShell
      gymName={gymName}
      roleLabel={isOwner ? L.ownerRole : 'Trainer'}
      userName={ownerProfile.name || gymName}
      onSignOut={signOut}
      commandItems={commandItems}
    >
      <div className="mb-6">
        <h1 className="font-syne font-black text-3xl mb-1" style={{ color: tokens.textPrimary }}>{gymName}</h1>
        <p style={{ color: tokens.textMuted }}>
          {attentionCount ? `${attentionCount} plan${attentionCount === 1 ? '' : 's'} waiting on your review · ${members.length} ${L.members.toLowerCase()}` : `${members.length} ${L.members.toLowerCase()}`}
        </p>
      </div>

      <div className="mb-6">
        <CoachTip context="gym" title={isOwner ? 'Today’s focus' : 'Coaching moment'}>
          {attentionCount
            ? `Start with Plan Review — ${attentionCount} AI-proposed adaptation${attentionCount === 1 ? '' : 's'} need${attentionCount === 1 ? 's' : ''} your approval before members see them.`
            : 'No pending reviews right now. Check the Attention page for members who may need a nudge or a check-in.'}
        </CoachTip>
      </div>

      <div className="mb-6">
        <QuickActionModals gymId={ownerProfile.gym_id} isOwner={isOwner} addMemberLabel={L.addMember} />
      </div>

      {!!attentionCount && (
        <button
          onClick={() => router.push('/gym-dashboard/plan-review')}
          className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl text-left transition-colors mb-6"
          style={{ background: `${tokens.warning}0D`, border: `1px solid ${tokens.warning}33` }}
        >
          <span className="text-sm font-medium" style={{ color: tokens.textPrimary }}>
            🤖 {attentionCount} AI-proposed plan{attentionCount === 1 ? '' : 's'} waiting on your review
          </span>
          <span className="text-xs font-semibold shrink-0" style={{ color: tokens.warning }}>Review →</span>
        </button>
      )}

      <div role="region" aria-label="Pending actions" className="mb-6">
        <PendingCheckins />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard context="gym" label={`Total ${L.members}`} value={stats.total} />
        <StatCard context="gym" label="Plans Generated" value={stats.plansGenerated} />
        <StatCard
          context="gym"
          label="This Month"
          value={stats.thisMonth}
          delta={thisMonthDelta !== 0 ? `${thisMonthDelta > 0 ? '↑' : '↓'} ${Math.abs(thisMonthDelta)} vs last month` : undefined}
          deltaTone={thisMonthDelta > 0 ? 'success' : 'muted'}
        />
        <StatCard context="gym" label="Avg BCA Score" value={stats.avgScore || '—'} />
      </div>
    </GymShell>
  )
}

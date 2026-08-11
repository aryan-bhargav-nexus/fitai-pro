'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { trackLogoutAndRedirect } from '@/lib/analytics/client'
import toast from 'react-hot-toast'
import LoadingSpinner from '@/components/ui/LoadingSpinner'
import EmptyState from '@/components/ui/EmptyState'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import GymShell from '@/components/gym/GymShell'
import { Bot } from 'lucide-react'
import { getLabels } from '@/lib/audience-labels'
import { resolveBrandTokens } from '@/lib/design/theme'
import type { Profile } from '@/types'

interface AdaptationRequest {
  id: string
  adaptation_level: number
  proposal_text: string
  proposed_changes: Record<string, unknown> | null
  status: string
  created_at: string
  reviewed_at: string | null
  profiles: { id: string; name: string } | null
  plans: { id: string } | null
}

interface Props {
  ownerProfile: Pick<Profile, 'role' | 'name'>
  gymName: string
  audience?: string
}

// Vytal V2 Milestone 3A — Plan Review promoted from a client-state tab to
// its own real route. Same AI adaptation queue/approve/reject flow.
export default function PlanReviewPageClient({ ownerProfile, gymName, audience = 'gym' }: Props) {
  const supabase = createClient()
  const L = getLabels(audience)
  const isOwner = ownerProfile.role === 'gym_owner'
  const tokens = resolveBrandTokens('gym')

  const [adaptationRequests, setAdaptationRequests] = useState<AdaptationRequest[]>([])
  const [loading, setLoading] = useState(false)
  const [reviewingId, setReviewingId] = useState<string | null>(null)
  const [pendingRejectId, setPendingRejectId] = useState<string | null>(null)

  const fetchAIQueue = async () => {
    setLoading(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch('/api/adaptation?status=pending', { headers: { Authorization: `Bearer ${session?.access_token}` } })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setAdaptationRequests(data.requests || [])
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load AI queue')
    } finally { setLoading(false) }
  }

  useEffect(() => { fetchAIQueue() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const reviewAdaptation = async (requestId: string, action: 'approve' | 'reject') => {
    setReviewingId(requestId)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch('/api/adaptation', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify({ requestId, action }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      toast.success(action === 'approve' ? 'Plan updated!' : 'Rejected')
      setAdaptationRequests(prev => prev.filter(r => r.id !== requestId))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to review request')
    } finally {
      setReviewingId(null)
      setPendingRejectId(null)
    }
  }

  const signOut = async () => {
    try { await supabase.auth.signOut({ scope: 'global' }) } catch {}
    trackLogoutAndRedirect()
  }

  return (
    <GymShell gymName={gymName} roleLabel={isOwner ? L.ownerRole : 'Trainer'} userName={ownerProfile.name || gymName} onSignOut={signOut}>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-syne font-black text-3xl mb-1" style={{ color: tokens.textPrimary }}>Plan Review</h1>
          <p style={{ color: tokens.textMuted }}>AI-proposed plan adaptations awaiting your review</p>
        </div>
        <button onClick={fetchAIQueue} className="px-3 py-1.5 rounded-xl text-xs font-semibold" style={{ border: `1px solid ${tokens.border}`, color: tokens.textMuted }}>↻ Refresh</button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16"><LoadingSpinner size={32} /></div>
      ) : adaptationRequests.length === 0 ? (
        <div className="flex justify-center py-8">
          <EmptyState context="gym" icon={<Bot size={32} />} title="All clear" description="No pending AI adaptations right now." />
        </div>
      ) : (
        <div className="space-y-4">
          {adaptationRequests.map(req => (
            <div key={req.id} className="rounded-2xl p-5" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
              <div className="flex items-start justify-between gap-4 mb-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-semibold" style={{ color: tokens.textPrimary }}>{req.profiles?.name || 'Unknown member'}</span>
                    <span className="text-xs px-2 py-0.5 rounded-full font-mono" style={{ background: req.adaptation_level === 2 ? `${tokens.warning}26` : `${tokens.accent}1A`, color: req.adaptation_level === 2 ? tokens.warning : tokens.accent, border: `1px solid ${req.adaptation_level === 2 ? `${tokens.warning}4D` : `${tokens.accent}33`}` }}>
                      Level {req.adaptation_level}
                    </span>
                  </div>
                  <p className="text-xs" style={{ color: tokens.textMuted }}>{new Date(req.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button onClick={() => setPendingRejectId(req.id)} disabled={reviewingId === req.id} className="px-3 py-1.5 rounded-xl text-xs font-semibold" style={{ background: `${tokens.danger}14`, border: `1px solid ${tokens.danger}4D`, color: tokens.danger }}>Reject</button>
                  <button onClick={() => reviewAdaptation(req.id, 'approve')} disabled={reviewingId === req.id} className="px-3 py-1.5 rounded-xl text-xs font-bold" style={{ background: '#F5F5F7', color: '#0E0E10' }}>
                    {reviewingId === req.id ? '…' : '✓ Approve & Apply'}
                  </button>
                </div>
              </div>
              <div className="rounded-xl p-4 text-sm leading-relaxed" style={{ background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}`, color: tokens.textSecondary }}>
                {req.proposal_text}
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={pendingRejectId !== null}
        onClose={() => setPendingRejectId(null)}
        onConfirm={() => pendingRejectId && reviewAdaptation(pendingRejectId, 'reject')}
        title="Reject this proposal?"
        description="This discards the AI-proposed plan adaptation. The member's plan stays unchanged."
        confirmLabel="Reject"
        loading={reviewingId === pendingRejectId}
        context="gym"
        danger
      />
    </GymShell>
  )
}

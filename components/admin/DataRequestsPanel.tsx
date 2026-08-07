'use client'

import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import Modal from '@/components/ui/Modal'
import Button from '@/components/ui/Button'

interface RequestRow {
  id: string
  member_id: string
  request_type: 'access_export' | 'correction' | 'deletion' | 'consent_withdrawal'
  status: 'pending' | 'in_progress' | 'completed' | 'rejected'
  member_note: string | null
  submitted_at: string
  profiles?: { name: string; email: string }
}

const TYPE_LABELS: Record<string, string> = {
  access_export: 'Access / export',
  correction: 'Correction',
  deletion: 'Deletion',
  consent_withdrawal: 'Consent withdrawal',
}

interface DataRequestsPanelProps {
  /** Fires with the open (pending/in_progress) request count after every load, so the parent tab can show a live badge instead of a hardcoded 0. */
  onPendingCountChange?: (count: number) => void
}

// Self-fetching, RLS-gated — same pattern as MemberCheckinHistory.tsx.
// Super_admin has a `for all` policy on member_data_requests (set in
// supabase/phase7-privacy-governance.sql), so resolution is a direct client
// write, matching how the existing Alerts (error_logs) tab already works —
// no new API route needed for this.
export default function DataRequestsPanel({ onPendingCountChange }: DataRequestsPanelProps) {
  const supabase = createClient()
  const [loading, setLoading] = useState(true)
  const [requests, setRequests] = useState<RequestRow[]>([])
  const [resolvingId, setResolvingId] = useState<string | null>(null)
  const [pendingResolution, setPendingResolution] = useState<{ id: string; status: 'completed' | 'rejected' } | null>(null)
  const [note, setNote] = useState('')

  async function load() {
    setLoading(true)
    const { data } = await supabase
      .from('member_data_requests')
      .select('id, member_id, request_type, status, member_note, submitted_at, profiles!member_data_requests_member_id_fkey(name, email)')
      .order('submitted_at', { ascending: false })
      .limit(100)
    setRequests((data as unknown as RequestRow[]) || [])
    setLoading(false)
  }

  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    onPendingCountChange?.(requests.filter(r => r.status === 'pending' || r.status === 'in_progress').length)
  }, [requests, onPendingCountChange])

  function openResolution(id: string, status: 'completed' | 'rejected') {
    setNote('')
    setPendingResolution({ id, status })
  }

  async function confirmResolve() {
    if (!pendingResolution) return
    const { id, status } = pendingResolution
    setResolvingId(id)
    const { error } = await supabase
      .from('member_data_requests')
      .update({ status, resolution_note: note.trim() || null, resolved_at: new Date().toISOString() })
      .eq('id', id)
    if (error) {
      console.error('Failed to resolve data request', error)
      toast.error("Couldn't update this request. Please try again.")
      setResolvingId(null)
      return
    }
    toast.success('Request updated')
    setRequests(prev => prev.map(r => (r.id === id ? { ...r, status } : r)))
    setResolvingId(null)
    setPendingResolution(null)
  }

  if (loading) return <div className="flex items-center justify-center py-12 text-white/30 text-sm">Loading…</div>

  const pending = requests.filter(r => r.status === 'pending' || r.status === 'in_progress')
  const resolved = requests.filter(r => r.status === 'completed' || r.status === 'rejected')

  return (
    <div>
      <h2 className="font-syne font-bold text-white mb-4">Privacy Requests</h2>
      <p className="text-white/40 text-sm mb-6">Member-submitted access, correction, deletion and consent-withdrawal requests. This is intake and status tracking, not automated processing — deletions still go through the existing member-removal flow.</p>

      {pending.length === 0 ? (
        <p className="text-white/30 text-sm mb-8">No open requests.</p>
      ) : (
        <div className="flex flex-col gap-3 mb-8">
          {pending.map(r => (
            <div key={r.id} className="rounded-xl p-4" style={{ background: '#111', border: '1px solid #1a1a1a' }}>
              <div className="flex items-center justify-between gap-3 mb-2">
                <div>
                  <span className="text-white font-semibold text-sm">{TYPE_LABELS[r.request_type] || r.request_type}</span>
                  <span className="text-white/30 text-xs ml-2">{r.profiles?.name || 'Member'} · {r.profiles?.email}</span>
                </div>
                <span className="text-white/30 text-xs">{new Date(r.submitted_at).toLocaleDateString('en-GB')}</span>
              </div>
              {r.member_note && <p className="text-white/50 text-sm mb-3">{r.member_note}</p>}
              <div className="flex gap-2">
                <button
                  onClick={() => openResolution(r.id, 'completed')}
                  disabled={resolvingId === r.id}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold"
                  style={{ background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.3)', color: '#4ade80' }}
                >
                  Mark completed
                </button>
                <button
                  onClick={() => openResolution(r.id, 'rejected')}
                  disabled={resolvingId === r.id}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold"
                  style={{ border: '1px solid #1a1a1a', color: 'rgba(255,255,255,0.4)' }}
                >
                  Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {resolved.length > 0 && (
        <>
          <h3 className="text-white/50 text-xs font-semibold uppercase tracking-wider mb-3">Resolved</h3>
          <div className="flex flex-col gap-2">
            {resolved.map(r => (
              <div key={r.id} className="rounded-xl p-3 flex items-center justify-between" style={{ background: '#0a0a0a', border: '1px solid #1a1a1a' }}>
                <span className="text-white/50 text-xs">{TYPE_LABELS[r.request_type] || r.request_type} — {r.profiles?.email}</span>
                <span className="text-xs font-semibold" style={{ color: r.status === 'completed' ? '#4ade80' : '#f87171' }}>{r.status}</span>
              </div>
            ))}
          </div>
        </>
      )}

      <Modal
        open={pendingResolution !== null}
        onClose={() => setPendingResolution(null)}
        title={pendingResolution?.status === 'completed' ? 'Mark request completed' : 'Reject request'}
        context="gym"
        preventClose={resolvingId !== null}
      >
        <p className="text-white/40 text-sm mb-3">
          {pendingResolution?.status === 'completed'
            ? 'Add an optional resolution note. The member will see this request marked as completed.'
            : 'Add an optional reason for rejecting this request.'}
        </p>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          placeholder="Note (optional)"
          className="w-full rounded-xl p-3 text-sm text-white bg-transparent outline-none resize-none mb-4"
          style={{ border: '1px solid #1a1a1a', background: '#111' }}
          autoFocus
        />
        <div className="flex gap-2 justify-end">
          <Button variant="ghost" context="gym" onClick={() => setPendingResolution(null)} disabled={resolvingId !== null}>
            Cancel
          </Button>
          <Button
            variant={pendingResolution?.status === 'rejected' ? 'danger' : 'primary'}
            context="gym"
            onClick={confirmResolve}
            loading={resolvingId !== null}
          >
            {pendingResolution?.status === 'completed' ? 'Mark completed' : 'Reject request'}
          </Button>
        </div>
      </Modal>
    </div>
  )
}

'use client'

import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import { CURRENT_POLICY_VERSIONS } from '@/lib/privacy/policies'

type RequestType = 'correction' | 'deletion' | 'consent_withdrawal'
type RequestStatus = 'pending' | 'in_progress' | 'completed' | 'rejected'

interface DataRequestRow {
  id: string
  request_type: RequestType | 'access_export'
  status: RequestStatus
  submitted_at: string
  resolution_note: string | null
}

const REQUEST_LABELS: Record<RequestType, string> = {
  correction: 'Correct something',
  deletion: 'Delete my account & data',
  consent_withdrawal: 'Withdraw consent',
}

const STATUS_LABELS: Record<RequestStatus, string> = {
  pending: 'Submitted — awaiting review',
  in_progress: 'Being reviewed',
  completed: 'Completed',
  rejected: 'Not accepted',
}

const cardCls = 'rounded-2xl p-6 mb-6'
const cardStyle = { background: '#111', border: '1px solid #1a1a1a' } as const
const labelCls = 'block text-xs font-semibold text-white/40 uppercase tracking-wider mb-2'
const fieldCls = 'w-full rounded-xl px-4 py-3 text-sm text-white placeholder-white/30 outline-none focus:border-[#3B82F6]'
const fieldStyle = { background: '#0d0d0d', border: '1px solid #1e1e1e' } as const

export default function MyDataSection() {
  const supabase = createClient()
  const [requestType, setRequestType] = useState<RequestType>('correction')
  const [note, setNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [requests, setRequests] = useState<DataRequestRow[] | null>(null)

  async function authFetch(url: string, opts: RequestInit = {}) {
    const { data: { session } } = await supabase.auth.getSession()
    return fetch(url, {
      ...opts,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session?.access_token ?? ''}`,
        ...(opts.headers || {}),
      },
    })
  }

  async function loadRequests() {
    try {
      const res = await authFetch('/api/member/data-requests')
      const data = await res.json()
      if (res.ok) setRequests(data.requests || [])
    } catch {
      setRequests([])
    }
  }

  useEffect(() => { loadRequests() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  async function submitRequest() {
    setSubmitting(true)
    try {
      const res = await authFetch('/api/member/data-requests', {
        method: 'POST',
        body: JSON.stringify({ requestType, memberNote: note || null }),
      })
      const data = await res.json()
      if (!res.ok) { toast.error(data.error || 'Could not submit your request'); return }
      toast.success(data.alreadyOpen ? 'You already have an open request of this type' : 'Request submitted — we will follow up by email')
      setNote('')
      loadRequests()
    } catch {
      toast.error('Network error. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div>
      <h2 className="font-syne font-bold text-xl text-white mb-4 mt-2">My Data</h2>

      <div className={cardCls} style={cardStyle}>
        <h3 className="text-white font-semibold mb-1">Your policy acceptance</h3>
        <p className="text-white/40 text-sm mb-4">
          You&apos;ve accepted the current Privacy Policy (v{CURRENT_POLICY_VERSIONS.privacy.version}) and Terms (v{CURRENT_POLICY_VERSIONS.terms.version}).{' '}
          <a href="/privacy" target="_blank" rel="noreferrer" className="underline hover:text-white">Review Privacy Policy</a>{' · '}
          <a href="/terms" target="_blank" rel="noreferrer" className="underline hover:text-white">Review Terms</a>
        </p>

        <h3 className="text-white font-semibold mb-1">Download your data</h3>
        <p className="text-white/40 text-sm mb-3">A JSON file of everything Vytal holds about you — generated on the spot, nothing pre-stored.</p>
        <a
          href="/api/member/export"
          className="inline-block px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-opacity"
          style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.15)' }}
        >
          Download my data (JSON)
        </a>
      </div>

      <div className={cardCls} style={cardStyle}>
        <h3 className="text-white font-semibold mb-1">Submit a request</h3>
        <p className="text-white/40 text-sm mb-4">
          Correction, deletion or consent withdrawal requests are reviewed by our team — this doesn&apos;t happen instantly.
        </p>
        <div className="mb-4">
          <label className={labelCls}>What do you need?</label>
          <select value={requestType} onChange={e => setRequestType(e.target.value as RequestType)} className={fieldCls} style={fieldStyle}>
            {Object.entries(REQUEST_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </div>
        <div className="mb-4">
          <label className={labelCls}>Details (optional)</label>
          <textarea value={note} onChange={e => setNote(e.target.value.slice(0, 1000))} rows={3} className={fieldCls} style={fieldStyle} placeholder="Tell us what you'd like us to do" />
        </div>
        <button
          onClick={submitRequest}
          disabled={submitting}
          className="px-5 py-2.5 rounded-xl text-sm font-semibold text-black transition-opacity disabled:opacity-60"
          style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)' }}
        >
          {submitting ? 'Submitting…' : 'Submit request'}
        </button>
      </div>

      {requests && requests.length > 0 && (
        <div className={cardCls} style={cardStyle}>
          <h3 className="text-white font-semibold mb-3">Your requests</h3>
          <div className="flex flex-col gap-2">
            {requests.map(r => (
              <div key={r.id} className="rounded-xl p-3 flex items-center justify-between gap-3" style={{ background: '#0a0a0a', border: '1px solid #1a1a1a' }}>
                <div>
                  <div className="text-white text-sm font-medium">{REQUEST_LABELS[r.request_type as RequestType] || r.request_type}</div>
                  <div className="text-white/30 text-xs">{new Date(r.submitted_at).toLocaleDateString('en-GB')}</div>
                </div>
                <span className="text-xs font-semibold" style={{ color: r.status === 'completed' ? '#4ADE80' : r.status === 'rejected' ? '#F87171' : '#60A5FA' }}>
                  {STATUS_LABELS[r.status]}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

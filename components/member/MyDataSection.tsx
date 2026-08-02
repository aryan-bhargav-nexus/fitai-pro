'use client'

import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import { CURRENT_POLICY_VERSIONS } from '@/lib/privacy/policies'
import { resolveBrandTokens } from '@/lib/design/theme'

// Only ever rendered from /profile (Gym member/trainer/owner/super_admin) —
// same fixed-context module-scope resolution as that page.
const tokens = resolveBrandTokens('gym')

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
const cardStyle = { background: tokens.surface, border: `1px solid ${tokens.border}` } as const
const labelCls = 'block text-xs font-semibold uppercase tracking-wider mb-2'
const labelStyle = { color: tokens.textMuted }
const fieldCls = 'w-full rounded-xl px-4 py-3 text-sm outline-none'
const fieldStyle = { background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}`, color: tokens.textPrimary } as const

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
      <h2 className="font-syne font-bold text-xl mb-4 mt-2" style={{ color: tokens.textPrimary }}>My Data</h2>

      <div className={cardCls} style={cardStyle}>
        <h3 className="font-semibold mb-1" style={{ color: tokens.textPrimary }}>Your policy acceptance</h3>
        <p className="text-sm mb-4" style={{ color: tokens.textMuted }}>
          You&apos;ve accepted the current Privacy Policy (v{CURRENT_POLICY_VERSIONS.privacy.version}) and Terms (v{CURRENT_POLICY_VERSIONS.terms.version}).{' '}
          <a href="/privacy" target="_blank" rel="noreferrer" className="underline" style={{ color: tokens.textSecondary }}>Review Privacy Policy</a>{' · '}
          <a href="/terms" target="_blank" rel="noreferrer" className="underline" style={{ color: tokens.textSecondary }}>Review Terms</a>
        </p>

        <h3 className="font-semibold mb-1" style={{ color: tokens.textPrimary }}>Download your data</h3>
        <p className="text-sm mb-3" style={{ color: tokens.textMuted }}>A JSON file of everything Vytal holds about you — generated on the spot, nothing pre-stored.</p>
        <a
          href="/api/member/export"
          className="inline-block px-5 py-2.5 rounded-xl text-sm font-semibold transition-opacity"
          style={{ background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}`, color: tokens.textPrimary }}
        >
          Download my data (JSON)
        </a>
      </div>

      <div className={cardCls} style={cardStyle}>
        <h3 className="font-semibold mb-1" style={{ color: tokens.textPrimary }}>Submit a request</h3>
        <p className="text-sm mb-4" style={{ color: tokens.textMuted }}>
          Correction, deletion or consent withdrawal requests are reviewed by our team — this doesn&apos;t happen instantly.
        </p>
        <div className="mb-4">
          <label className={labelCls} style={labelStyle}>What do you need?</label>
          <select value={requestType} onChange={e => setRequestType(e.target.value as RequestType)} className={fieldCls} style={fieldStyle}>
            {Object.entries(REQUEST_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </div>
        <div className="mb-4">
          <label className={labelCls} style={labelStyle}>Details (optional)</label>
          <textarea value={note} onChange={e => setNote(e.target.value.slice(0, 1000))} rows={3} className={fieldCls} style={fieldStyle} placeholder="Tell us what you'd like us to do" />
        </div>
        <button
          onClick={submitRequest}
          disabled={submitting}
          className="px-5 py-2.5 rounded-xl text-sm font-semibold text-black transition-opacity disabled:opacity-60"
          style={{ background: tokens.accentGradient }}
        >
          {submitting ? 'Submitting…' : 'Submit request'}
        </button>
      </div>

      {requests && requests.length > 0 && (
        <div className={cardCls} style={cardStyle}>
          <h3 className="font-semibold mb-3" style={{ color: tokens.textPrimary }}>Your requests</h3>
          <div className="flex flex-col gap-2">
            {requests.map(r => (
              <div key={r.id} className="rounded-xl p-3 flex items-center justify-between gap-3" style={{ background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}` }}>
                <div>
                  <div className="text-sm font-medium" style={{ color: tokens.textPrimary }}>{REQUEST_LABELS[r.request_type as RequestType] || r.request_type}</div>
                  <div className="text-xs" style={{ color: tokens.textMuted }}>{new Date(r.submitted_at).toLocaleDateString('en-GB')}</div>
                </div>
                <span className="text-xs font-semibold" style={{ color: r.status === 'completed' ? tokens.success : r.status === 'rejected' ? tokens.danger : tokens.accent }}>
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

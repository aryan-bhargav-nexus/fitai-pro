'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import toast from 'react-hot-toast'

type Status = 'loading' | 'none' | 'pending' | 'approved'

export default function RequestCheckin() {
  const supabase = createClient()
  const [status, setStatus] = useState<Status>('loading')
  const [submitting, setSubmitting] = useState(false)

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

  async function load() {
    try {
      const res = await authFetch('/api/attendance/check-in')
      const data = await res.json().catch(() => ({}))
      setStatus(res.ok ? (data.status || 'none') : 'none')
    } catch {
      setStatus('none')
    }
  }

  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  async function request() {
    setSubmitting(true)
    try {
      const res = await authFetch('/api/attendance/check-in', { method: 'POST' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { toast.error(data.error || 'Could not request check-in'); return }
      setStatus(data.status || 'pending')
      toast.success(data.status === 'approved' ? "You're checked in today" : 'Check-in requested — your gym will approve it')
    } catch {
      toast.error('Network error. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const box = 'rounded-2xl p-5 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3'

  if (status === 'approved') {
    return (
      <div className={box} style={{ background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.3)' }}>
        <div className="flex items-center gap-3">
          <span className="text-xl">✅</span>
          <div>
            <div className="text-white font-semibold">Checked in today</div>
            <div className="text-white/50 text-sm">Your streak and Vytal Score are counting this visit.</div>
          </div>
        </div>
      </div>
    )
  }

  if (status === 'pending') {
    return (
      <div className={box} style={{ background: 'rgba(234,179,8,0.08)', border: '1px solid rgba(234,179,8,0.3)' }}>
        <div className="flex items-center gap-3">
          <span className="text-xl">⏳</span>
          <div>
            <div className="text-white font-semibold">Check-in requested</div>
            <div className="text-white/50 text-sm">Waiting for your gym to approve it.</div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className={box} style={{ background: '#111', border: '1px solid #1a1a1a' }}>
      <div className="flex items-center gap-3">
        <span className="text-xl">📍</span>
        <div>
          <div className="text-white font-semibold">At the gym?</div>
          <div className="text-white/50 text-sm">Request a check-in — your trainer approves it to log your visit.</div>
        </div>
      </div>
      <button
        onClick={request}
        disabled={submitting || status === 'loading'}
        className="shrink-0 px-5 py-2.5 rounded-xl text-sm font-bold text-black transition-opacity disabled:opacity-60"
        style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)' }}
      >
        {submitting ? 'Requesting…' : 'Request check-in'}
      </button>
    </div>
  )
}

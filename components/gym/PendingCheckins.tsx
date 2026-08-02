'use client'

import { useCallback, useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import toast from 'react-hot-toast'
import { resolveBrandTokens } from '@/lib/design/theme'

type Pending = { id: string; member_id: string; name: string; requested_at: string }

export default function PendingCheckins() {
  const supabase = createClient()
  const tokens = resolveBrandTokens('gym')
  const [list, setList] = useState<Pending[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)

  const authFetch = useCallback(async (url: string, opts: RequestInit = {}) => {
    const { data: { session } } = await supabase.auth.getSession()
    return fetch(url, {
      ...opts,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session?.access_token ?? ''}`,
        ...(opts.headers || {}),
      },
    })
  }, [supabase])

  const load = useCallback(async () => {
    try {
      const res = await authFetch('/api/attendance/pending')
      const data = await res.json().catch(() => ({}))
      setList(res.ok ? (data.pending || []) : [])
    } catch {
      setList([])
    } finally {
      setLoading(false)
    }
  }, [authFetch])

  useEffect(() => {
    load()
    const t = setInterval(load, 20000) // refresh every 20s
    return () => clearInterval(t)
  }, [load])

  async function review(id: string, decision: 'approve' | 'reject') {
    setBusy(id)
    try {
      const res = await authFetch('/api/attendance/review', {
        method: 'POST',
        body: JSON.stringify({ requestId: id, decision }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { toast.error(data.error || 'Action failed'); return }
      toast.success(decision === 'approve' ? 'Check-in approved' : 'Request rejected')
      setList(l => l.filter(p => p.id !== id))
    } catch {
      toast.error('Network error. Please try again.')
    } finally {
      setBusy(null)
    }
  }

  if (loading) return null

  return (
    <div className="rounded-2xl p-5 mb-6" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-syne font-bold flex items-center gap-2" style={{ color: tokens.textPrimary }}>
          Check-in requests
          {list.length > 0 && (
            <span className="text-xs font-bold px-2 py-0.5 rounded-full text-black" style={{ background: tokens.accentGradient }}>
              {list.length}
            </span>
          )}
        </h2>
      </div>

      {list.length === 0 ? (
        <p className="text-sm" style={{ color: tokens.textMuted }}>No pending check-ins right now.</p>
      ) : (
        <div className="space-y-2">
          {list.map(p => (
            <div key={p.id} className="flex items-center justify-between gap-3 rounded-xl px-4 py-3" style={{ background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}` }}>
              <div>
                <div className="text-sm font-medium" style={{ color: tokens.textPrimary }}>{p.name}</div>
                <div className="text-xs" style={{ color: tokens.textMuted }}>Requested {new Date(p.requested_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => review(p.id, 'approve')}
                  disabled={busy === p.id}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold text-black transition-opacity disabled:opacity-50"
                  style={{ background: tokens.accentGradient }}
                >
                  Approve
                </button>
                <button
                  onClick={() => review(p.id, 'reject')}
                  disabled={busy === p.id}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50"
                  style={{ background: 'transparent', border: `1px solid ${tokens.border}`, color: tokens.textSecondary }}
                >
                  Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

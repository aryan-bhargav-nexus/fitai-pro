'use client'

import { useState } from 'react'
import toast from 'react-hot-toast'
import { INDIVIDUAL_COLORS } from '@/components/individual/palette'

interface PrivacyActionsProps {
  hasPendingDeletion: boolean
}

// Wires the already-existing, already-shared Privacy-governance backend
// (Phase 2 Part 11: "prefer functional basics" over another "Coming soon")
// — /api/member/export and /api/member/data-requests were built for the Gym
// product's member data-rights flow and are audience-agnostic: both resolve
// the caller's own profile server-side from the session, so reusing them
// here duplicates no logic and creates no new authorization surface.
export default function PrivacyActions({ hasPendingDeletion }: PrivacyActionsProps) {
  const [exporting, setExporting] = useState(false)
  const [requesting, setRequesting] = useState(false)
  const [pending, setPending] = useState(hasPendingDeletion)
  const [confirming, setConfirming] = useState(false)

  const exportData = async () => {
    setExporting(true)
    try {
      const res = await fetch('/api/member/export')
      if (!res.ok) {
        const { error } = await res.json().catch(() => ({ error: 'Export failed.' }))
        toast.error(error || 'Export failed.')
        return
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `vytal-my-data-${new Date().toISOString().slice(0, 10)}.json`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      toast.success('Your data export has downloaded.')
    } catch {
      toast.error('Could not export your data. Please try again.')
    }
    setExporting(false)
  }

  const requestDeletion = async () => {
    setRequesting(true)
    try {
      const res = await fetch('/api/member/data-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestType: 'deletion' }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data.error || 'Could not submit your request.')
        setRequesting(false)
        return
      }
      setPending(true)
      setConfirming(false)
      toast.success(data.alreadyOpen ? 'A deletion request is already open.' : 'Deletion request submitted.')
    } catch {
      toast.error('Could not submit your request. Please try again.')
    }
    setRequesting(false)
  }

  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}>
      <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}>
        <div>
          <div className="text-white/80 text-sm font-medium">Export my data</div>
          <div className="text-white/30 text-xs mt-0.5">A complete, usable copy of everything Vytal holds about you</div>
        </div>
        <button type="button" onClick={exportData} disabled={exporting}
          className="text-xs px-4 py-2 rounded-xl font-semibold shrink-0 ml-4" style={{ background: '#1a1a1a', color: 'rgba(255,255,255,0.6)' }}>
          {exporting ? 'Exporting...' : 'Export'}
        </button>
      </div>

      <div className="px-5 py-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-white/80 text-sm font-medium">Delete my account &amp; data</div>
            <div className="text-white/30 text-xs mt-0.5">Permanent, subject only to disclosed legal retention</div>
          </div>
          {pending ? (
            <span className="text-xs px-4 py-2 rounded-xl shrink-0 ml-4" style={{ background: 'rgba(239,68,68,0.12)', color: '#F87171' }}>Request pending</span>
          ) : (
            <button type="button" onClick={() => setConfirming(true)}
              className="text-xs px-4 py-2 rounded-xl font-semibold shrink-0 ml-4" style={{ background: 'rgba(239,68,68,0.12)', color: '#F87171' }}>
              Request deletion
            </button>
          )}
        </div>
        {confirming && (
          <div className="mt-4 rounded-xl p-4" style={{ background: '#0a0a0a', border: '1px solid rgba(239,68,68,0.25)' }}>
            <p className="text-white/60 text-xs leading-relaxed mb-3">
              This submits a request to permanently delete your Vytal Individual account and data. It does not happen instantly — you&rsquo;ll be contacted to confirm before anything is removed.
            </p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setConfirming(false)} className="text-xs px-4 py-2 rounded-xl" style={{ background: '#1a1a1a', color: 'rgba(255,255,255,0.6)' }}>Cancel</button>
              <button type="button" onClick={requestDeletion} disabled={requesting} className="text-xs px-4 py-2 rounded-xl font-semibold" style={{ background: '#F87171', color: '#000' }}>
                {requesting ? 'Submitting...' : 'Confirm request'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

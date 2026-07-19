'use client'

import { useState } from 'react'
import { INDIVIDUAL_COLORS } from '@/components/individual/palette'

interface VyraProposalCardProps {
  title: string
  whatChanges: string
  why: string
  whatStaysTheSame: string
  /** Returns whether the change actually succeeded — a card never claims "Applied" for a failed write (Phase 4 Finalization Part 3/6). */
  onApply: () => Promise<{ ok: boolean; note?: string }>
  onCancel: () => void
}

// The single confirmation shape every material VYRA change uses (Phase 4
// Part 12) — no vague "are you sure?" dialogs. Always states what will
// change, why, and what stays the same, before offering Apply/Cancel.
export default function VyraProposalCard({ title, whatChanges, why, whatStaysTheSame, onApply, onCancel }: VyraProposalCardProps) {
  const [applying, setApplying] = useState(false)
  const [applied, setApplied] = useState(false)
  const [note, setNote] = useState<string | undefined>(undefined)

  const apply = async () => {
    setApplying(true)
    const result = await onApply()
    setApplying(false)
    // Only the confirmed outcome is shown — a rejected/failed mutation
    // leaves the card in its normal state so the person can see the error
    // (surfaced via toast by the caller) and decide whether to retry.
    if (result.ok) {
      setApplied(true)
      setNote(result.note)
    }
  }

  if (applied) {
    return (
      <div className="rounded-xl p-4 text-xs" style={{ background: 'rgba(16,185,129,0.1)', border: `1px solid ${INDIVIDUAL_COLORS.emerald}55`, color: INDIVIDUAL_COLORS.emerald }}>
        Applied — {title.toLowerCase()} updated.
        {note && <p className="mt-1.5" style={{ color: '#F59E0B' }}>{note}</p>}
      </div>
    )
  }

  return (
    <div className="rounded-xl p-4" style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}>
      <div className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: INDIVIDUAL_COLORS.blue }}>{title}</div>
      <dl className="space-y-2 text-xs mb-4">
        <div>
          <dt className="text-white/40 mb-0.5">What will change</dt>
          <dd className="text-white/85" style={{ whiteSpace: 'pre-line' }}>{whatChanges}</dd>
        </div>
        <div>
          <dt className="text-white/40 mb-0.5">Why</dt>
          <dd className="text-white/70">{why}</dd>
        </div>
        <div>
          <dt className="text-white/40 mb-0.5">What stays the same</dt>
          <dd className="text-white/70">{whatStaysTheSame}</dd>
        </div>
      </dl>
      <div className="flex gap-2">
        <button type="button" onClick={onCancel} className="text-xs px-4 py-2 rounded-lg" style={{ background: '#1a1a1a', color: 'rgba(255,255,255,0.6)' }}>
          Cancel
        </button>
        <button type="button" onClick={apply} disabled={applying} className="flex-1 text-xs font-semibold px-4 py-2 rounded-lg text-black" style={{ background: applying ? 'rgba(59,130,246,0.4)' : INDIVIDUAL_COLORS.gradient }}>
          {applying ? 'Applying...' : 'Apply change'}
        </button>
      </div>
    </div>
  )
}

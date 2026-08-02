'use client'

import { useState } from 'react'
import { resolveBrandTokens } from '@/lib/design/theme'

const tokens = resolveBrandTokens('individual')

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
      <div className="rounded-xl p-4 text-xs" style={{ background: `${tokens.accentSecondary}1A`, border: `1px solid ${tokens.accentSecondary}55`, color: tokens.accentSecondary }}>
        Applied — {title.toLowerCase()} updated.
        {note && <p className="mt-1.5" style={{ color: tokens.warning }}>{note}</p>}
      </div>
    )
  }

  return (
    <div className="rounded-xl p-4" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
      <div className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: tokens.accent }}>{title}</div>
      <dl className="space-y-2 text-xs mb-4">
        <div>
          <dt className="mb-0.5" style={{ color: tokens.textMuted }}>What will change</dt>
          <dd style={{ color: tokens.textSecondary, whiteSpace: 'pre-line' }}>{whatChanges}</dd>
        </div>
        <div>
          <dt className="mb-0.5" style={{ color: tokens.textMuted }}>Why</dt>
          <dd style={{ color: tokens.textSecondary }}>{why}</dd>
        </div>
        <div>
          <dt className="mb-0.5" style={{ color: tokens.textMuted }}>What stays the same</dt>
          <dd style={{ color: tokens.textSecondary }}>{whatStaysTheSame}</dd>
        </div>
      </dl>
      <div className="flex gap-2">
        <button type="button" onClick={onCancel} className="text-xs px-4 py-2 rounded-lg" style={{ background: tokens.surfaceSubtle, color: tokens.textSecondary }}>
          Cancel
        </button>
        <button type="button" onClick={apply} disabled={applying} className="flex-1 text-xs font-semibold px-4 py-2 rounded-lg text-black" style={{ background: applying ? `${tokens.accent}66` : tokens.accentGradient }}>
          {applying ? 'Applying...' : 'Apply change'}
        </button>
      </div>
    </div>
  )
}

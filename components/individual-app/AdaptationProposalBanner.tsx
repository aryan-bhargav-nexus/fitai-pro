'use client'

import { useState } from 'react'
import { INDIVIDUAL_COLORS } from '@/components/individual/palette'
import { VYRA_NAME } from '@/lib/individual/vyra'
import { useVyra } from './VyraProvider'

// Phase 4 Part 18/19/20 — a REPEATED, real pattern (never a single bad day)
// surfaces this banner on Home. It never mutates anything itself — "Review
// adjustment" opens the normal VYRA conversation with the pattern already
// summarized, so the actual proposal still goes through the same
// classify → propose → confirm → apply pipeline as any other change
// (Phase 4 Part 7). This is an entry point, not a second mutation path.
export default function AdaptationProposalBanner() {
  const { openVyra } = useVyra()
  const [dismissed, setDismissed] = useState(false)
  if (dismissed) return null

  return (
    <div className="rounded-2xl p-5 mb-6" style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.35)' }}>
      <div className="text-[11px] font-bold uppercase tracking-widest mb-2" style={{ color: '#F59E0B' }}>{VYRA_NAME} noticed something</div>
      <p className="text-white/80 text-sm leading-relaxed mb-4">
        Your recovery has been lower than usual across several recent check-ins. Your current training volume may be harder to recover from right now.
        I can review your current block and propose a small adjustment while keeping your main goal unchanged.
      </p>
      <div className="flex gap-2">
        <button type="button" onClick={() => setDismissed(true)} className="text-xs px-4 py-2 rounded-xl" style={{ background: INDIVIDUAL_COLORS.card, color: 'rgba(255,255,255,0.5)' }}>
          Not now
        </button>
        <button
          type="button"
          onClick={() => openVyra('My recovery check-ins have been low lately — can you review my current training block?')}
          className="text-xs font-semibold px-4 py-2 rounded-xl text-black"
          style={{ background: 'linear-gradient(135deg, #F59E0B, #FBBF24)' }}
        >
          Review adjustment
        </button>
      </div>
    </div>
  )
}

'use client'

import { useProductTour } from './tour/ProductTourProvider'
import { INDIVIDUAL_COLORS } from '@/components/individual/palette'

// Phase 5 Part 15 — Settings replay entry points. Replaying either
// walkthrough never resets subscription/trial state: these buttons only
// ever touch pwa_walkthrough_seen / product_walkthrough_seen (see
// walkthroughState.ts), nothing billing-related.
export default function ReplayWalkthroughButtons() {
  const { start: startProductTour } = useProductTour()

  const replayPwaWalkthrough = () => {
    window.dispatchEvent(new Event('vytal:replay-pwa-walkthrough'))
  }

  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}>
      <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}>
        <div>
          <div className="text-white/80 text-sm font-medium">Product walkthrough</div>
          <div className="text-white/30 text-xs mt-0.5">Replay the guided tour of Home, Training, Nutrition and more</div>
        </div>
        <button type="button" onClick={startProductTour} className="text-xs px-4 py-2 rounded-xl font-semibold shrink-0" style={{ background: '#1a1a1a', color: 'rgba(255,255,255,0.7)' }}>
          Replay
        </button>
      </div>
      <div className="flex items-center justify-between px-5 py-4">
        <div>
          <div className="text-white/80 text-sm font-medium">Add to Home Screen</div>
          <div className="text-white/30 text-xs mt-0.5">See the install steps for your device again</div>
        </div>
        <button type="button" onClick={replayPwaWalkthrough} className="text-xs px-4 py-2 rounded-xl font-semibold shrink-0" style={{ background: '#1a1a1a', color: 'rgba(255,255,255,0.7)' }}>
          Replay
        </button>
      </div>
    </div>
  )
}

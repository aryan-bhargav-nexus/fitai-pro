'use client'

import { useProductTour } from './tour/ProductTourProvider'
import { resolveBrandTokens } from '@/lib/design/theme'

const tokens = resolveBrandTokens('individual')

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
    <div className="rounded-2xl overflow-hidden" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
      <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: `1px solid ${tokens.border}` }}>
        <div>
          <div className="text-sm font-medium" style={{ color: tokens.textSecondary }}>Product walkthrough</div>
          <div className="text-xs mt-0.5" style={{ color: tokens.textMuted }}>Replay the guided tour of Home, Training, Nutrition and more</div>
        </div>
        <button type="button" onClick={startProductTour} className="text-xs px-4 py-2 rounded-xl font-semibold shrink-0" style={{ background: tokens.surfaceSubtle, color: tokens.textSecondary }}>
          Replay
        </button>
      </div>
      <div className="flex items-center justify-between px-5 py-4">
        <div>
          <div className="text-sm font-medium" style={{ color: tokens.textSecondary }}>Add to Home Screen</div>
          <div className="text-xs mt-0.5" style={{ color: tokens.textMuted }}>See the install steps for your device again</div>
        </div>
        <button type="button" onClick={replayPwaWalkthrough} className="text-xs px-4 py-2 rounded-xl font-semibold shrink-0" style={{ background: tokens.surfaceSubtle, color: tokens.textSecondary }}>
          Replay
        </button>
      </div>
    </div>
  )
}

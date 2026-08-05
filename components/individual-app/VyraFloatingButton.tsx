'use client'

import { useVyra } from './VyraProvider'
import VyraOrb from './VyraOrb'
import { resolveBrandTokens } from '@/lib/design/theme'
import { VYRA_TRIGGER_POSITION_CLASS } from '@/lib/design/layout'

const tokens = resolveBrandTokens('individual')

// The persistent, global "naturally accessible throughout" entry point
// (Phase 4 Part 4) — no sixth primary nav tab, just a small floating
// trigger present on every Individual app screen via IndividualShell.
// Bottom offset is the shared BOTTOM_NAV_CLEARANCE constant (lib/design/
// layout.ts) so this can never drift back into overlapping the bottom nav.
export default function VyraFloatingButton() {
  const { openVyra } = useVyra()
  return (
    <button
      type="button"
      onClick={() => openVyra()}
      aria-label="Ask VYRA"
      className={`${VYRA_TRIGGER_POSITION_CLASS} bottom-[calc(6rem+env(safe-area-inset-bottom))] md:bottom-6 w-14 h-14 rounded-full flex items-center justify-center`}
      style={{ background: tokens.surface, border: `1px solid ${tokens.border}`, boxShadow: '0 4px 24px rgba(0,0,0,0.4)' }}
    >
      <VyraOrb state="idle" size={28} />
    </button>
  )
}

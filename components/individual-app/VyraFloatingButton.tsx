'use client'

import { useVyra } from './VyraProvider'
import VyraOrb from './VyraOrb'
import { resolveBrandTokens } from '@/lib/design/theme'

const tokens = resolveBrandTokens('individual')

// The persistent, global "naturally accessible throughout" entry point
// (Phase 4 Part 4) — no sixth primary nav tab, just a small floating
// trigger present on every Individual app screen via IndividualShell.
export default function VyraFloatingButton() {
  const { openVyra } = useVyra()
  return (
    <button
      type="button"
      onClick={() => openVyra()}
      aria-label="Ask VYRA"
      className="fixed z-30 bottom-[calc(6rem+env(safe-area-inset-bottom))] right-5 md:bottom-6 md:right-6 w-14 h-14 rounded-full flex items-center justify-center"
      style={{ background: tokens.surface, border: `1px solid ${tokens.accent}66`, boxShadow: '0 4px 24px rgba(0,0,0,0.4)' }}
    >
      <VyraOrb state="idle" size={28} />
    </button>
  )
}

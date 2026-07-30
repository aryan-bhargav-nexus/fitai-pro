'use client'

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import VyraOverlay from './VyraOverlay'
import type { WorkoutAssistantActiveContext } from '@/lib/individual/workoutUi'

interface VyraContextValue {
  openVyra: (prefill?: string, activeContext?: WorkoutAssistantActiveContext) => void
  closeVyra: () => void
}

const VyraUIContext = createContext<VyraContextValue | null>(null)

export function useVyra(): VyraContextValue {
  const ctx = useContext(VyraUIContext)
  if (!ctx) throw new Error('useVyra must be used within VyraProvider')
  return ctx
}

// Mounted once in the Individual shell (Phase 4 Part 4) so "Ask VYRA" is
// reachable from anywhere — Home, Training, Nutrition, or a persistent
// global trigger — without each surface needing its own overlay instance
// or duplicated conversation state.
export default function VyraProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false)
  const [prefill, setPrefill] = useState<string | undefined>(undefined)
  // Phase 2F Part 3/13 — structured "active exercise" context, carried for
  // the lifetime of this overlay instance so every message sent while it's
  // open stays grounded in the same workout/exercise it was opened from.
  const [activeContext, setActiveContext] = useState<WorkoutAssistantActiveContext | undefined>(undefined)

  const openVyra = useCallback((initial?: string, ctx?: WorkoutAssistantActiveContext) => {
    setPrefill(initial)
    setActiveContext(ctx)
    setIsOpen(true)
  }, [])
  const closeVyra = useCallback(() => setIsOpen(false), [])
  // Session 2 (performance pass) — same fix as AIChatProvider: avoid a new
  // object literal (and therefore every consumer rerendering) on every
  // isOpen/prefill/activeContext change.
  const value = useMemo(() => ({ openVyra, closeVyra }), [openVyra, closeVyra])

  return (
    <VyraUIContext.Provider value={value}>
      {children}
      {isOpen && <VyraOverlay initialPrefill={prefill} activeContext={activeContext} onClose={closeVyra} />}
    </VyraUIContext.Provider>
  )
}

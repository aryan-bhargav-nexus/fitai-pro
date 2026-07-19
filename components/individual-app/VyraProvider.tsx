'use client'

import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import VyraOverlay from './VyraOverlay'

interface VyraContextValue {
  openVyra: (prefill?: string) => void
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

  const openVyra = useCallback((initial?: string) => {
    setPrefill(initial)
    setIsOpen(true)
  }, [])
  const closeVyra = useCallback(() => setIsOpen(false), [])

  return (
    <VyraUIContext.Provider value={{ openVyra, closeVyra }}>
      {children}
      {isOpen && <VyraOverlay initialPrefill={prefill} onClose={closeVyra} />}
    </VyraUIContext.Provider>
  )
}

'use client'

import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import AIChat from './AIChat'
import type { WorkoutAssistantActiveContext } from '@/lib/individual/workoutUi'

interface AIChatContextValue {
  openChat: (prefill?: string, activeContext?: WorkoutAssistantActiveContext) => void
  closeChat: () => void
}

const AIChatUIContext = createContext<AIChatContextValue | null>(null)

export function useAIChat(): AIChatContextValue {
  const ctx = useContext(AIChatUIContext)
  if (!ctx) throw new Error('useAIChat must be used within AIChatProvider')
  return ctx
}

// Phase 2F — the Gym-product mirror of VyraProvider (components/
// individual-app/VyraProvider.tsx): lets a contextual trigger elsewhere on
// the page (e.g. "Ask AI Trainer" from an active exercise) open the SAME
// AIChat widget instance with a prefilled question and structured active-
// workout context, rather than each surface needing its own chat state.
export default function AIChatProvider({ memberId, children }: { memberId: string; children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false)
  const [prefill, setPrefill] = useState<string | undefined>(undefined)
  const [activeContext, setActiveContext] = useState<WorkoutAssistantActiveContext | undefined>(undefined)

  const openChat = useCallback((initial?: string, ctx?: WorkoutAssistantActiveContext) => {
    setPrefill(initial)
    setActiveContext(ctx)
    setIsOpen(true)
  }, [])
  const closeChat = useCallback(() => setIsOpen(false), [])

  return (
    <AIChatUIContext.Provider value={{ openChat, closeChat }}>
      {children}
      <AIChat memberId={memberId} open={isOpen} onOpenChange={setIsOpen} initialPrefill={prefill} activeContext={activeContext} />
    </AIChatUIContext.Provider>
  )
}

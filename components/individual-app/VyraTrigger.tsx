'use client'

import { useVyra } from './VyraProvider'
import VyraOrb from './VyraOrb'
import { VYRA_NAME } from '@/lib/individual/vyra'
import { INDIVIDUAL_COLORS } from '@/components/individual/palette'
import type { WorkoutAssistantActiveContext } from '@/lib/individual/workoutUi'

interface VyraTriggerProps {
  /** What to pre-fill the conversation with — makes this a contextual entry point (Phase 4 Part 4). */
  prefill?: string
  /** Structured, server-verified active exercise/session context (Phase 2F Part 3/14). */
  activeContext?: WorkoutAssistantActiveContext
  label?: string
  variant?: 'prominent' | 'subtle'
}

// One reusable trigger, styled two ways (Phase 4 Part 21/22: "do not
// clutter every exercise with AI branding") — prominent for Home's primary
// "Ask VYRA" entry point, subtle for contextual per-plan/per-exercise/
// per-meal entry points elsewhere.
export default function VyraTrigger({ prefill, activeContext, label = `Ask ${VYRA_NAME}`, variant = 'subtle' }: VyraTriggerProps) {
  const { openVyra } = useVyra()

  if (variant === 'prominent') {
    return (
      <button
        type="button"
        data-tour="vyra-trigger"
        onClick={() => openVyra(prefill, activeContext)}
        className="w-full rounded-2xl p-5 flex items-center gap-4 text-left transition-colors"
        style={{ background: 'rgba(59,130,246,0.08)', border: `1px solid ${INDIVIDUAL_COLORS.blue}55` }}
      >
        <VyraOrb state="idle" size={36} />
        <div>
          <div className="text-white font-semibold text-sm">{label}</div>
          <div className="text-white/40 text-xs mt-0.5">Ask about your plan, request a change, or just check in.</div>
        </div>
      </button>
    )
  }

  return (
    <button
      type="button"
      onClick={() => openVyra(prefill, activeContext)}
      className="text-xs px-3 py-1.5 rounded-full font-medium"
      style={{ background: 'rgba(59,130,246,0.1)', border: `1px solid ${INDIVIDUAL_COLORS.blue}40`, color: INDIVIDUAL_COLORS.blue }}
    >
      {label}
    </button>
  )
}

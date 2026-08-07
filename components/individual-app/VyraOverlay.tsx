'use client'

import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { resolveBrandTokens } from '@/lib/design/theme'
import { VYRA_NAME, VYRA_POSITIONING, type VyraVisualState } from '@/lib/individual/vyra'

const tokens = resolveBrandTokens('individual')
import { MOTION_SHEET_SPRING } from '@/lib/motion'
import VyraOrb from './VyraOrb'
import VyraProposalCard from './VyraProposalCard'
import type { WorkoutAssistantActiveContext } from '@/lib/individual/workoutUi'
import type {
  VyraChatMessage,
  VyraWorkoutProposal as WorkoutProposal,
  VyraNutritionProposal as NutritionProposal,
  VyraMealProposal as MealProposal,
  VyraRecurringConstraintProposal as RecurringConstraintProposal,
} from '@/lib/vyra/types'
import { readVyraStream, createStreamRequestGuard } from '@/lib/vyra/stream'

// Phase 3A Part 11 — shared internal message/proposal shapes with Gym's AI
// Trainer widget (AIChat.tsx). Individual's usage is the full superset
// (Gym's capability table denies every proposal capability, so its own
// usage never populates these fields) — this is a type-only consolidation,
// not a behavior change.
type ChatMessage = VyraChatMessage

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

// The reusable assistant surface (Phase 4 Part 4) — a bottom sheet on
// mobile, a right-side panel on desktop, both via the same responsive
// classes rather than two separate components. Built for Vytal Individual
// specifically: this is not the Gym AIChat widget's blue/cyan neon styling
// reused, it's a fresh surface on Individual's own resolved tokens.
export default function VyraOverlay({ initialPrefill, activeContext, onClose }: { initialPrefill?: string; activeContext?: WorkoutAssistantActiveContext; onClose: () => void }) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState(initialPrefill || '')
  const [orbState, setOrbState] = useState<VyraVisualState>('idle')
  const scrollRef = useRef<HTMLDivElement>(null)
  // Phase 3B Part 13/16/20 — one guard per overlay instance, so a stream
  // from a superseded (aborted or simply outraced) request can never append
  // into a newer assistant message, and one AbortController per in-flight
  // request so navigating away/closing/sending again cancels cleanly —
  // including the upstream Gemini call itself (lib/gemini.ts::streamModelText
  // forwards this signal to the SDK).
  const guardRef = useRef(createStreamRequestGuard())
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages])

  // This overlay is fully unmounted when VyraProvider closes it — abort
  // whatever's still in flight rather than letting it drain into nothing.
  useEffect(() => {
    return () => { abortRef.current?.abort() }
  }, [])

  // Every other dialog surface (Modal/Sheet/Drawer) closes on Escape — this
  // hand-rolled overlay was missing it.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const send = async (text?: string) => {
    const messageText = (text ?? input).trim()
    if (!messageText) return
    setInput('')
    setOrbState('thinking')

    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    const requestId = guardRef.current.startNew()

    setMessages(prev => [...prev, { id: `u-${Date.now()}`, role: 'user', content: messageText }])
    const assistantId = `a-${Date.now()}`
    let started = false
    // Vytal OS §17 — distinguishes a grounded explanation ('teaching') from
    // a mutation proposal ('adaptation') once the turn finishes, instead of
    // settling straight back to 'idle' either way.
    let hadAdaptation = false

    try {
      const res = await fetch('/api/vyra/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // Carried for the life of this overlay (Part 3/13) — the same
        // active exercise/session this conversation was opened from stays
        // attached to every message sent while it's open.
        body: JSON.stringify({ message: messageText, activeContext }),
        signal: controller.signal,
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        if (!guardRef.current.isCurrent(requestId)) return
        toast.error(data.error || 'VYRA could not respond.')
        setOrbState('idle')
        return
      }

      for await (const event of readVyraStream(res)) {
        if (!guardRef.current.isCurrent(requestId)) return

        if (event.type === 'text_delta') {
          if (!started) {
            started = true
            // First visible text — leave the "thinking" loading state now,
            // not after the whole answer finishes (Part 5).
            setOrbState('insight')
            setMessages(prev => [...prev, { id: assistantId, role: 'assistant', content: event.text }])
          } else {
            setMessages(prev => prev.map(m => m.id === assistantId ? { ...m, content: m.content + event.text } : m))
          }
        } else if (event.type === 'proposal') {
          const isAdaptation = event.intent === 'workout_modification' || event.intent === 'nutrition_modification' || event.intent === 'schedule_change' || !!event.recurringConstraintProposal
          if (isAdaptation) { setOrbState('adaptation'); hadAdaptation = true }
          setMessages(prev => prev.map(m => m.id === assistantId ? {
            ...m,
            workoutProposal: event.workoutProposal ?? null,
            nutritionProposal: event.nutritionProposal ?? null,
            mealProposal: event.mealProposal ?? null,
            recurringConstraintProposal: event.recurringConstraintProposal ?? null,
            memoryProposal: event.memoryProposal ?? null,
            planId: event.planId,
            actionId: event.actionId ?? null,
          } : m))
        } else if (event.type === 'error') {
          toast.error(event.message || 'VYRA could not respond.')
          // Do not present partial/failed text as a finished answer — remove
          // the in-progress bubble entirely, matching the pre-streaming
          // failure behavior (Part 17).
          if (started) setMessages(prev => prev.filter(m => m.id !== assistantId))
          setOrbState('idle')
          return
        }
        // 'done' carries no data — completion is just "the loop ended
        // without an error," handled after the loop below.
      }

      if (guardRef.current.isCurrent(requestId)) {
        if (started && !hadAdaptation) setOrbState('teaching')
        setTimeout(() => { if (guardRef.current.isCurrent(requestId)) setOrbState('idle') }, 1200)
      }
    } catch (err) {
      if (!guardRef.current.isCurrent(requestId)) return
      // An aborted fetch (superseded by a newer send, or the overlay
      // closing) is expected, not a failure — nothing to show the user.
      if (err instanceof DOMException && err.name === 'AbortError') return
      toast.error('Something went wrong reaching VYRA.')
      if (started) setMessages(prev => prev.filter(m => m.id !== assistantId))
      setOrbState('idle')
    }
  }

  const applyWorkout = async (planId: string | null | undefined, actionId: string | null | undefined, proposal: WorkoutProposal): Promise<{ ok: boolean }> => {
    if (!planId) { toast.error('No active plan to update.'); return { ok: false } }
    if (!actionId) { toast.error('This proposal has expired — please ask again.'); return { ok: false } }
    const res = await fetch('/api/vyra/apply-mutation', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'workout', planId, actionId, proposal }),
    })
    const data = await res.json()
    if (!res.ok) { toast.error(data.error || 'Could not apply that change.'); return { ok: false } }
    toast.success('Updated with VYRA.')
    return { ok: true }
  }

  const applyNutrition = async (planId: string | null | undefined, actionId: string | null | undefined, proposal: NutritionProposal): Promise<{ ok: boolean }> => {
    if (!planId) { toast.error('No active plan to update.'); return { ok: false } }
    if (!actionId) { toast.error('This proposal has expired — please ask again.'); return { ok: false } }
    const res = await fetch('/api/vyra/apply-mutation', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'nutrition', planId, actionId, proposal }),
    })
    const data = await res.json()
    if (!res.ok) { toast.error(data.error || 'Could not apply that change.'); return { ok: false } }
    toast.success('Updated with VYRA.')
    return { ok: true }
  }

  const applyMeal = async (planId: string | null | undefined, actionId: string | null | undefined, proposal: MealProposal): Promise<{ ok: boolean }> => {
    if (!planId) { toast.error('No active plan to update.'); return { ok: false } }
    if (!actionId) { toast.error('This proposal has expired — please ask again.'); return { ok: false } }
    const res = await fetch('/api/vyra/apply-mutation', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'meal', planId, actionId, proposal }),
    })
    const data = await res.json()
    if (!res.ok) { toast.error(data.error || 'Could not apply that change.'); return { ok: false } }
    toast.success('Updated with VYRA.')
    return { ok: true }
  }

  const applyRecurringConstraint = async (
    planId: string | null | undefined, actionId: string | null | undefined, proposal: RecurringConstraintProposal, memory: { memoryType: string; memoryKey: string; memoryValue: string } | null,
  ): Promise<{ ok: boolean; note?: string }> => {
    if (!planId) { toast.error('No active plan to update.'); return { ok: false } }
    if (!actionId) { toast.error('This proposal has expired — please ask again.'); return { ok: false } }
    if (!memory) { toast.error("Missing what to remember — please ask again."); return { ok: false } }
    const res = await fetch('/api/vyra/apply-mutation', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'recurring_constraint', planId, actionId, proposal, memory }),
    })
    const data = await res.json()
    if (!res.ok) { toast.error(data.error || 'Could not apply that change.'); return { ok: false } }
    // Honest, asymmetric outcome reporting (Phase 4 Finalization Part 3/6):
    // the plan write already succeeded by this point — a failed memory save
    // is reported as a note, never silently dropped or claimed as full success.
    if (data.memorySaved === false) {
      toast.error(data.warning || "Plan updated, but I couldn't save this as a standing preference.")
      return { ok: true, note: data.warning }
    }
    toast.success("Updated with VYRA, and I'll remember this.")
    return { ok: true }
  }

  const confirmMemory = async (msgId: string, memory: { memoryType: string; memoryKey: string; memoryValue: string }) => {
    const res = await fetch('/api/vyra/memory', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(memory),
    })
    if (res.ok) {
      toast.success("I'll remember that.")
      setMessages(prev => prev.map(mm => mm.id === msgId ? { ...mm, memoryProposal: null } : mm))
    } else {
      toast.error('Could not save that.')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center sm:justify-end" role="dialog" aria-label="VYRA">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <motion.div
        initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={MOTION_SHEET_SPRING}
        className="relative w-full sm:w-[420px] sm:h-full max-h-[85dvh] sm:max-h-full rounded-t-3xl sm:rounded-none flex flex-col"
        style={{ background: tokens.background, borderLeft: `1px solid ${tokens.border}` }}
      >
        <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: `1px solid ${tokens.border}` }}>
          <div className="flex items-center gap-3">
            <VyraOrb state={orbState} size={32} />
            <div>
              <div className="font-syne font-bold text-sm" style={{ color: tokens.textPrimary }}>{VYRA_NAME}</div>
              <div className="text-[10px]" style={{ color: tokens.textMuted }}>{VYRA_POSITIONING}</div>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="text-lg leading-none transition-colors" style={{ color: tokens.textMuted }}>×</button>
        </div>

        {/* Vytal OS §17/§27 — streamed responses were a plain, silent div;
            aria-live="polite" lets assistive tech pick up the completed
            answer instead of nothing. */}
        <div ref={scrollRef} aria-live="polite" className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {messages.length === 0 && (
            <p className="text-xs leading-relaxed" style={{ color: tokens.textMuted }}>
              Ask about your plan, request a change, or just check in. {VYRA_NAME} only reasons over your own data — nothing invented, nothing silently changed.
            </p>
          )}
          {messages.map(m => (
            <div key={m.id}>
              <div
                className="rounded-2xl px-4 py-2.5 text-sm max-w-[85%]"
                style={m.role === 'user'
                  ? { background: tokens.accentGradient, color: '#000', marginLeft: 'auto' }
                  : { background: tokens.surface, color: tokens.textSecondary, border: `1px solid ${tokens.border}` }}
              >
                {m.content}
              </div>

              {m.workoutProposal && (
                <div className="mt-2">
                  <VyraProposalCard
                    title="Replace exercise"
                    whatChanges={`${m.workoutProposal.previous.name} → ${m.workoutProposal.replacement.name} (${m.workoutProposal.day})`}
                    why={m.workoutProposal.reason}
                    whatStaysTheSame="Everything else in your plan — sets, reps, and every other day are unchanged."
                    onApply={() => applyWorkout(m.planId, m.actionId, m.workoutProposal!)}
                    onCancel={() => setMessages(prev => prev.map(mm => mm.id === m.id ? { ...mm, workoutProposal: null } : mm))}
                  />
                </div>
              )}

              {m.nutritionProposal && !('rejected' in m.nutritionProposal) && (
                <div className="mt-2">
                  <VyraProposalCard
                    title="Replace food item"
                    whatChanges={`${m.nutritionProposal.previous.food} → ${m.nutritionProposal.replacement.food} (${m.nutritionProposal.meal}, ${m.nutritionProposal.day})`}
                    why={m.nutritionProposal.reason}
                    whatStaysTheSame="The rest of your nutrition plan is unchanged."
                    onApply={() => applyNutrition(m.planId, m.actionId, m.nutritionProposal as NutritionProposal)}
                    onCancel={() => setMessages(prev => prev.map(mm => mm.id === m.id ? { ...mm, nutritionProposal: null } : mm))}
                  />
                </div>
              )}
              {m.nutritionProposal && 'rejected' in m.nutritionProposal && (
                <p className="mt-2 text-xs rounded-xl p-3" style={{ color: tokens.textMuted, background: `${tokens.danger}14`, border: `1px solid ${tokens.danger}40` }}>
                  {m.nutritionProposal.reason}
                </p>
              )}

              {m.mealProposal && !('rejected' in m.mealProposal) && (
                <div className="mt-2">
                  <VyraProposalCard
                    title="Replace meal"
                    whatChanges={`${m.mealProposal.previousMeal.meal} (${m.mealProposal.day}) → ${m.mealProposal.newMeal.items.map(i => i.food).join(', ')}`}
                    why={m.mealProposal.reason}
                    whatStaysTheSame="Every other meal and day in your plan is unchanged."
                    onApply={() => applyMeal(m.planId, m.actionId, m.mealProposal as MealProposal)}
                    onCancel={() => setMessages(prev => prev.map(mm => mm.id === m.id ? { ...mm, mealProposal: null } : mm))}
                  />
                </div>
              )}
              {m.mealProposal && 'rejected' in m.mealProposal && (
                <p className="mt-2 text-xs rounded-xl p-3" style={{ color: tokens.textMuted, background: `${tokens.danger}14`, border: `1px solid ${tokens.danger}40` }}>
                  {m.mealProposal.reason}
                </p>
              )}

              {m.recurringConstraintProposal && !('rejected' in m.recurringConstraintProposal) && (() => {
                const rc: RecurringConstraintProposal = m.recurringConstraintProposal
                return (
                  <div className="mt-2">
                    <VyraProposalCard
                      title={`${capitalize(rc.day)} — recurring change`}
                      whatChanges={rc.changes
                        .map(c => `${capitalize(rc.day)} ${c.meal}\n${c.previous.food} → ${c.replacement.food}`)
                        .join('\n\n')}
                      why={rc.reason}
                      whatStaysTheSame="Your overall nutrition objective and the rest of your weekly plan remain unchanged."
                      onApply={() => applyRecurringConstraint(m.planId, m.actionId, rc, m.memoryProposal ?? null)}
                      onCancel={() => setMessages(prev => prev.map(mm => mm.id === m.id ? { ...mm, recurringConstraintProposal: null } : mm))}
                    />
                  </div>
                )
              })()}
              {m.recurringConstraintProposal && 'rejected' in m.recurringConstraintProposal && (
                <p className="mt-2 text-xs rounded-xl p-3" style={{ color: tokens.textMuted, background: `${tokens.danger}14`, border: `1px solid ${tokens.danger}40` }}>
                  {m.recurringConstraintProposal.reason}
                </p>
              )}

              {m.memoryProposal && (
                <div className="mt-2 rounded-xl p-3 flex items-center justify-between gap-3" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
                  <span className="text-xs" style={{ color: tokens.textSecondary }}>Remember: {m.memoryProposal.memoryValue}?</span>
                  <div className="flex gap-2 shrink-0">
                    <button type="button" onClick={() => setMessages(prev => prev.map(mm => mm.id === m.id ? { ...mm, memoryProposal: null } : mm))} className="text-[11px] px-3 py-1.5 rounded-lg" style={{ background: tokens.surfaceSubtle, color: tokens.textMuted }}>No thanks</button>
                    <button type="button" onClick={() => confirmMemory(m.id, m.memoryProposal!)} className="text-[11px] font-semibold px-3 py-1.5 rounded-lg text-black" style={{ background: tokens.accentGradient }}>Remember this</button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        <form onSubmit={e => { e.preventDefault(); send() }} className="p-4 flex gap-2" style={{ borderTop: `1px solid ${tokens.border}` }}>
          <input
            type="text" value={input} onChange={e => setInput(e.target.value)}
            placeholder={`Ask ${VYRA_NAME} anything...`}
            className="flex-1 px-4 py-2.5 rounded-xl text-sm"
            style={{ background: tokens.surface, border: `1px solid ${tokens.border}`, outline: 'none', color: tokens.textPrimary }}
          />
          <button type="submit" className="px-4 py-2.5 rounded-xl font-semibold text-black text-sm" style={{ background: tokens.accentGradient }}>
            Send
          </button>
        </form>
      </motion.div>
    </div>
  )
}

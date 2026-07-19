'use client'

import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { INDIVIDUAL_COLORS } from '@/components/individual/palette'
import { VYRA_NAME, VYRA_POSITIONING, type VyraVisualState } from '@/lib/individual/vyra'
import VyraOrb from './VyraOrb'
import VyraProposalCard from './VyraProposalCard'

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  workoutProposal?: WorkoutProposal | null
  nutritionProposal?: NutritionProposal | { rejected: true; reason: string } | null
  memoryProposal?: { memoryType: string; memoryKey: string; memoryValue: string } | null
  planId?: string | null
}

interface WorkoutProposal {
  type: 'replace_exercise'
  day: string; split: 'split_a' | 'split_b'
  previous: { name: string; exercise_id: string }
  replacement: { name: string; exercise_id: string }
  reason: string
}
interface NutritionProposal {
  type: 'replace_meal_item'
  day: string; meal: string
  previous: { food: string }
  replacement: { food: string }
  reason: string
}

// The reusable assistant surface (Phase 4 Part 4) — a bottom sheet on
// mobile, a right-side panel on desktop, both via the same responsive
// classes rather than two separate components. Built for Vytal Individual
// specifically: this is not the Gym AIChat widget's blue/cyan neon styling
// reused, it's a fresh surface on INDIVIDUAL_COLORS.
export default function VyraOverlay({ initialPrefill, onClose }: { initialPrefill?: string; onClose: () => void }) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState(initialPrefill || '')
  const [orbState, setOrbState] = useState<VyraVisualState>('idle')
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages])

  const send = async (text?: string) => {
    const messageText = (text ?? input).trim()
    if (!messageText) return
    setInput('')
    setOrbState('thinking')
    setMessages(prev => [...prev, { id: `u-${Date.now()}`, role: 'user', content: messageText }])

    try {
      const res = await fetch('/api/vyra/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: messageText }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || 'VYRA could not respond.')
        setOrbState('idle')
        return
      }

      const isAdaptation = data.intent === 'workout_modification' || data.intent === 'nutrition_modification' || data.intent === 'schedule_change'
      setOrbState(isAdaptation ? 'adaptation' : 'insight')
      setMessages(prev => [...prev, {
        id: `a-${Date.now()}`, role: 'assistant', content: data.message,
        workoutProposal: data.workoutProposal, nutritionProposal: data.nutritionProposal,
        memoryProposal: data.memoryProposal, planId: data.planId,
      }])
      setTimeout(() => setOrbState('idle'), 1200)
    } catch {
      toast.error('Something went wrong reaching VYRA.')
      setOrbState('idle')
    }
  }

  const applyWorkout = async (planId: string | null | undefined, proposal: WorkoutProposal) => {
    if (!planId) { toast.error('No active plan to update.'); return }
    const res = await fetch('/api/vyra/apply-mutation', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'workout', planId, proposal }),
    })
    const data = await res.json()
    if (!res.ok) { toast.error(data.error || 'Could not apply that change.'); return }
    toast.success('Updated with VYRA.')
  }

  const applyNutrition = async (planId: string | null | undefined, proposal: NutritionProposal) => {
    if (!planId) { toast.error('No active plan to update.'); return }
    const res = await fetch('/api/vyra/apply-mutation', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'nutrition', planId, proposal }),
    })
    const data = await res.json()
    if (!res.ok) { toast.error(data.error || 'Could not apply that change.'); return }
    toast.success('Updated with VYRA.')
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
        initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', damping: 28, stiffness: 300 }}
        className="relative w-full sm:w-[420px] sm:h-full max-h-[85vh] sm:max-h-full rounded-t-3xl sm:rounded-none flex flex-col"
        style={{ background: INDIVIDUAL_COLORS.bg, borderLeft: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}
      >
        <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}>
          <div className="flex items-center gap-3">
            <VyraOrb state={orbState} size={32} />
            <div>
              <div className="text-white font-syne font-bold text-sm">{VYRA_NAME}</div>
              <div className="text-white/30 text-[10px]">{VYRA_POSITIONING}</div>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="text-white/40 hover:text-white text-lg leading-none">×</button>
        </div>

        <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {messages.length === 0 && (
            <p className="text-white/30 text-xs leading-relaxed">
              Ask about your plan, request a change, or just check in. {VYRA_NAME} only reasons over your own data — nothing invented, nothing silently changed.
            </p>
          )}
          {messages.map(m => (
            <div key={m.id}>
              <div
                className="rounded-2xl px-4 py-2.5 text-sm max-w-[85%]"
                style={m.role === 'user'
                  ? { background: INDIVIDUAL_COLORS.gradient, color: '#000', marginLeft: 'auto' }
                  : { background: INDIVIDUAL_COLORS.card, color: 'rgba(255,255,255,0.85)', border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}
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
                    onApply={() => applyWorkout(m.planId, m.workoutProposal!)}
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
                    onApply={() => applyNutrition(m.planId, m.nutritionProposal as NutritionProposal)}
                    onCancel={() => setMessages(prev => prev.map(mm => mm.id === m.id ? { ...mm, nutritionProposal: null } : mm))}
                  />
                </div>
              )}

              {m.nutritionProposal && 'rejected' in m.nutritionProposal && (
                <p className="mt-2 text-xs text-white/40 rounded-xl p-3" style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)' }}>
                  {m.nutritionProposal.reason}
                </p>
              )}

              {m.memoryProposal && (
                <div className="mt-2 rounded-xl p-3 flex items-center justify-between gap-3" style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}>
                  <span className="text-white/60 text-xs">Remember: {m.memoryProposal.memoryValue}?</span>
                  <div className="flex gap-2 shrink-0">
                    <button type="button" onClick={() => setMessages(prev => prev.map(mm => mm.id === m.id ? { ...mm, memoryProposal: null } : mm))} className="text-[11px] px-3 py-1.5 rounded-lg" style={{ background: '#1a1a1a', color: 'rgba(255,255,255,0.5)' }}>No thanks</button>
                    <button type="button" onClick={() => confirmMemory(m.id, m.memoryProposal!)} className="text-[11px] font-semibold px-3 py-1.5 rounded-lg text-black" style={{ background: INDIVIDUAL_COLORS.gradient }}>Remember this</button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        <form onSubmit={e => { e.preventDefault(); send() }} className="p-4 flex gap-2" style={{ borderTop: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}>
          <input
            type="text" value={input} onChange={e => setInput(e.target.value)}
            placeholder={`Ask ${VYRA_NAME} anything...`}
            className="flex-1 px-4 py-2.5 rounded-xl text-white text-sm"
            style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}`, outline: 'none' }}
          />
          <button type="submit" className="px-4 py-2.5 rounded-xl font-semibold text-black text-sm" style={{ background: INDIVIDUAL_COLORS.gradient }}>
            Send
          </button>
        </form>
      </motion.div>
    </div>
  )
}

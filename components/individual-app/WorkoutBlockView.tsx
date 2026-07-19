'use client'

import { useState } from 'react'
import { INDIVIDUAL_COLORS } from '@/components/individual/palette'
import { getActiveBlock } from '@/lib/individual/splitLogic'
import type { IndividualWorkoutPlan, IndividualTrainingDay, IndividualExercisePrescription } from '@/lib/individual/planSchema'
import NextBlockButton from './NextBlockButton'

interface WorkoutBlockViewProps {
  plan: IndividualWorkoutPlan
  activationDate: string
}

// Phase 3 Part 8 — built from scratch for Vytal Individual, not the Gym
// WorkoutTab restyled. The one job this component cannot fail at: it must be
// impossible to misread which split is active right now. Active-block
// computation is imported, deterministic application logic (splitLogic.ts)
// — never recalculated ad hoc here, and never asked of the AI.
export default function WorkoutBlockView({ plan, activationDate }: WorkoutBlockViewProps) {
  const status = getActiveBlock(activationDate)
  const [showUpcoming, setShowUpcoming] = useState(false)

  if (status.block === 'complete') {
    return <BlockComplete plan={plan} />
  }

  const activeSplitKey = status.block === 'A' ? 'split_a' : 'split_b'
  const upcomingSplitKey = status.block === 'A' ? 'split_b' : 'split_a'
  const activeFocus = status.block === 'A' ? plan.block_summary.split_a_focus : plan.block_summary.split_b_focus
  const upcomingLabel = status.block === 'A' ? 'Split B — Weeks 3–4' : 'Split A — Weeks 1–2 (already completed)'

  return (
    <div>
      <div
        className="rounded-2xl p-5 mb-6"
        style={{ background: 'rgba(59,130,246,0.08)', border: `1px solid ${INDIVIDUAL_COLORS.blue}55` }}
      >
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-widest mb-1" style={{ color: INDIVIDUAL_COLORS.blue }}>
              {status.label}
            </div>
            <p className="text-white/60 text-sm">{activeFocus}</p>
          </div>
          <span className="text-white/30 text-xs shrink-0">Training week {Math.min(status.weekNumber, 4)} of 4</span>
        </div>
      </div>

      <div className="space-y-4">
        {plan.days.map(day => (
          <DayCard key={day.day} day={day} exercises={day[activeSplitKey]} />
        ))}
      </div>

      <button
        type="button"
        onClick={() => setShowUpcoming(s => !s)}
        className="w-full mt-6 rounded-2xl p-4 text-left flex items-center justify-between"
        style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}
      >
        <span className="text-white/50 text-xs">
          {status.block === 'A' ? `Upcoming: ${upcomingLabel}` : `Reference: ${upcomingLabel}`}
        </span>
        <span className="text-white/30 text-xs">{showUpcoming ? 'Hide' : 'Preview'}</span>
      </button>

      {showUpcoming && (
        <div className="space-y-4 mt-4 opacity-70">
          {plan.days.map(day => (
            <DayCard key={`${day.day}-upcoming`} day={day} exercises={day[upcomingSplitKey]} />
          ))}
        </div>
      )}

      <p className="text-white/25 text-xs mt-6 leading-relaxed">{plan.block_summary.progression_note}</p>
    </div>
  )
}

function DayCard({ day, exercises }: { day: IndividualTrainingDay; exercises: IndividualExercisePrescription[] }) {
  const [expanded, setExpanded] = useState(false)
  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}>
      <button type="button" onClick={() => setExpanded(e => !e)} className="w-full flex items-center justify-between px-5 py-4 text-left">
        <div>
          <div className="text-white font-semibold text-sm">{day.day}</div>
          <div className="text-white/40 text-xs mt-0.5">{day.focus}</div>
        </div>
        <span className="text-white/30 text-xs">{expanded ? '−' : `${exercises.length} exercises`}</span>
      </button>
      {expanded && (
        <div className="px-5 pb-5 space-y-3" style={{ borderTop: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}>
          {day.warmup && <p className="text-white/35 text-xs pt-4"><span className="text-white/50 font-medium">Warm-up:</span> {day.warmup}</p>}
          {exercises.map((ex, i) => (
            <div key={`${ex.exercise_id}-${i}`} className="rounded-xl p-4" style={{ background: '#0a0a0a' }}>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-white text-sm font-medium">{ex.name}</span>
                <span className="text-white/30 text-[11px]">{ex.sets} × {ex.reps}</span>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-white/40 mb-2">
                <span>Rest {ex.rest_seconds}s</span>
                <span>Effort: {ex.effort}</span>
              </div>
              <p className="text-white/45 text-xs leading-relaxed">{ex.intent}</p>
              <p className="text-white/30 text-[11px] mt-1.5"><span className="text-white/40">Progression:</span> {ex.progression}</p>
            </div>
          ))}
          {day.cooldown && <p className="text-white/35 text-xs"><span className="text-white/50 font-medium">Cool-down:</span> {day.cooldown}</p>}
        </div>
      )}
    </div>
  )
}

function BlockComplete({ plan }: { plan: IndividualWorkoutPlan }) {
  return (
    <div className="rounded-2xl p-8 text-center" style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}>
      <h2 className="font-syne font-bold text-xl text-white mb-3">Your 4-week block is complete</h2>
      <p className="text-white/50 text-sm leading-relaxed mb-2 max-w-md mx-auto">
        You&rsquo;ve finished both Split A and Split B of &ldquo;{plan.plan_name}&rdquo;. Generate your next block to keep progressing —
        this uses one plan refresh from your subscription.
      </p>
      <NextBlockButton />
    </div>
  )
}

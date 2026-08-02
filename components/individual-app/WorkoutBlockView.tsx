'use client'

import { useState } from 'react'
import { resolveBrandTokens } from '@/lib/design/theme'
import { getActiveBlock } from '@/lib/individual/splitLogic'
import type { IndividualWorkoutPlan, IndividualTrainingDay, IndividualExercisePrescription } from '@/lib/individual/planSchema'
import { VYRA_NAME } from '@/lib/individual/vyra'
import NextBlockButton from './NextBlockButton'
import VyraTrigger from './VyraTrigger'
import ResumeWorkoutBanner from '@/components/workout/ResumeWorkoutBanner'
import StartDayWorkoutButton from '@/components/workout/StartDayWorkoutButton'

// Individual-only component — safe to resolve once at module scope.
const tokens = resolveBrandTokens('individual')

interface WorkoutBlockViewProps {
  plan: IndividualWorkoutPlan
  activationDate: string
  /** exercise_ids that are currently the result of a confirmed VYRA edit — Phase 4 Part 21. */
  vyraEditedExerciseIds?: Set<string>
  /** Phase 2D Part 2 — an in_progress workout_sessions row already exists for this member. */
  hasActiveWorkout?: boolean
  activeWorkoutDayLabel?: string | null
}

// Phase 3 Part 8 — built from scratch for Vytal Individual, not the Gym
// WorkoutTab restyled. The one job this component cannot fail at: it must be
// impossible to misread which split is active right now. Active-block
// computation is imported, deterministic application logic (splitLogic.ts)
// — never recalculated ad hoc here, and never asked of the AI.
export default function WorkoutBlockView({ plan, activationDate, vyraEditedExerciseIds, hasActiveWorkout, activeWorkoutDayLabel }: WorkoutBlockViewProps) {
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
        style={{ background: `${tokens.accent}14`, border: `1px solid ${tokens.accent}55` }}
      >
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-widest mb-1" style={{ color: tokens.accent }}>
              {status.label}
            </div>
            <p className="text-sm" style={{ color: tokens.textSecondary }}>{activeFocus}</p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs" style={{ color: tokens.textMuted }}>Training week {Math.min(status.weekNumber, 4)} of 4</span>
            <VyraTrigger prefill={`Explain why my current training plan ("${plan.plan_name}") looks the way it does.`} label={`Ask ${VYRA_NAME} about this plan`} />
          </div>
        </div>
      </div>

      {hasActiveWorkout && activeWorkoutDayLabel && <ResumeWorkoutBanner dayLabel={activeWorkoutDayLabel} />}

      <div className="space-y-4">
        {plan.days.map(day => (
          <DayCard key={day.day} day={day} exercises={day[activeSplitKey]} vyraEditedExerciseIds={vyraEditedExerciseIds} showStartButton={!hasActiveWorkout} />
        ))}
      </div>

      <button
        type="button"
        onClick={() => setShowUpcoming(s => !s)}
        className="w-full mt-6 rounded-2xl p-4 text-left flex items-center justify-between"
        style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}
      >
        <span className="text-xs" style={{ color: tokens.textSecondary }}>
          {status.block === 'A' ? `Upcoming: ${upcomingLabel}` : `Reference: ${upcomingLabel}`}
        </span>
        <span className="text-xs" style={{ color: tokens.textMuted }}>{showUpcoming ? 'Hide' : 'Preview'}</span>
      </button>

      {showUpcoming && (
        <div className="space-y-4 mt-4 opacity-70">
          {plan.days.map(day => (
            <DayCard key={`${day.day}-upcoming`} day={day} exercises={day[upcomingSplitKey]} vyraEditedExerciseIds={vyraEditedExerciseIds} />
          ))}
        </div>
      )}

      <p className="text-xs mt-6 leading-relaxed" style={{ color: tokens.textMuted }}>{plan.block_summary.progression_note}</p>
    </div>
  )
}

function DayCard({ day, exercises, vyraEditedExerciseIds, showStartButton }: { day: IndividualTrainingDay; exercises: IndividualExercisePrescription[]; vyraEditedExerciseIds?: Set<string>; showStartButton?: boolean }) {
  const [expanded, setExpanded] = useState(false)
  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
      <button type="button" onClick={() => setExpanded(e => !e)} className="w-full flex items-center justify-between px-5 py-4 text-left">
        <div>
          <div className="font-semibold text-sm" style={{ color: tokens.textPrimary }}>{day.day}</div>
          <div className="text-xs mt-0.5" style={{ color: tokens.textMuted }}>{day.focus}</div>
        </div>
        <span className="text-xs" style={{ color: tokens.textMuted }}>{expanded ? '−' : `${exercises.length} exercises`}</span>
      </button>
      {expanded && (
        <div className="px-5 pb-5 space-y-3" style={{ borderTop: `1px solid ${tokens.border}` }}>
          {day.warmup && <p className="text-xs pt-4" style={{ color: tokens.textMuted }}><span className="font-medium" style={{ color: tokens.textSecondary }}>Warm-up:</span> {day.warmup}</p>}
          {exercises.map((ex, i) => (
            <div key={`${ex.exercise_id}-${i}`} className="rounded-xl p-4" style={{ background: tokens.surfaceSubtle }}>
              <div className="flex items-center justify-between mb-1.5 gap-2">
                <span className="text-sm font-medium" style={{ color: tokens.textPrimary }}>{ex.name}</span>
                <div className="flex items-center gap-2 shrink-0">
                  {vyraEditedExerciseIds?.has(ex.exercise_id) && (
                    <span className="text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-full" style={{ background: `${tokens.warning}1F`, color: tokens.warning }}>
                      Updated with {VYRA_NAME}
                    </span>
                  )}
                  <span className="text-[11px]" style={{ color: tokens.textMuted }}>{ex.sets} × {ex.reps}</span>
                </div>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] mb-2" style={{ color: tokens.textMuted }}>
                <span>Rest {ex.rest_seconds}s</span>
                <span>Effort: {ex.effort}</span>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: tokens.textSecondary }}>{ex.intent}</p>
              <p className="text-[11px] mt-1.5 mb-2" style={{ color: tokens.textMuted }}><span style={{ color: tokens.textSecondary }}>Progression:</span> {ex.progression}</p>
              <VyraTrigger prefill={`My gym doesn't have the equipment for ${ex.name} — can you suggest an alternative?`} label={`Ask ${VYRA_NAME}`} />
            </div>
          ))}
          {day.cooldown && <p className="text-xs" style={{ color: tokens.textMuted }}><span className="font-medium" style={{ color: tokens.textSecondary }}>Cool-down:</span> {day.cooldown}</p>}
          {showStartButton && <StartDayWorkoutButton dayLabel={day.day} />}
        </div>
      )}
    </div>
  )
}

function BlockComplete({ plan }: { plan: IndividualWorkoutPlan }) {
  return (
    <div className="rounded-2xl p-8 text-center" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
      <h2 className="font-syne font-bold text-xl mb-3" style={{ color: tokens.textPrimary }}>Your 4-week block is complete</h2>
      <p className="text-sm leading-relaxed mb-2 max-w-md mx-auto" style={{ color: tokens.textSecondary }}>
        You&rsquo;ve finished both Split A and Split B of &ldquo;{plan.plan_name}&rdquo;. Generate your next block to keep progressing —
        this uses one plan refresh from your subscription.
      </p>
      <NextBlockButton />
    </div>
  )
}

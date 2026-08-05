'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Lock } from 'lucide-react'
import Card from '@/components/ui/Card'
import Chip from '@/components/ui/Chip'
import Button from '@/components/ui/Button'
import ResumeWorkoutBanner from '@/components/workout/ResumeWorkoutBanner'
import StartDayWorkoutButton from '@/components/workout/StartDayWorkoutButton'
import { resolveTokens } from '@/lib/design/memberTokens'
import type { GymWorkoutPlan, GymTrainingDay, GymExercisePrescription } from '@/lib/gym/planSchema'

function formatRest(seconds: number): string {
  return `${seconds}s`
}

interface GymTrainingViewProps {
  plan: GymWorkoutPlan
  isFree?: boolean
  hasActiveWorkout?: boolean
  activeWorkoutDayLabel?: string | null
}

// Phase 4B Part 6 — Gym Training's card-based redesign for validated gym_v1
// plans, replacing the old <table> viewer (components/member/WorkoutTab.tsx,
// still used as-is for any plan that ISN'T gym_v1 — Part 6: legacy plans
// stay on their existing safe path, never fuzzy-matched or force-migrated).
// Visual/interaction pattern deliberately mirrors WorkoutBlockView's DayCard
// (components/individual-app/WorkoutBlockView.tsx) so Gym Training reads as
// the same quality of product as Individual Training, built on the shared
// Card/Chip/Button primitives — Gym's schema (flat exercises, cue/
// muscle_group) is different enough from Individual's (split A/B, effort/
// intent/progression) that the two stay separate components rather than one
// component juggling both shapes (Part 7: small composable pieces, not a
// prop-heavy mega-component). The actual logging experience underneath
// (StartDayWorkoutButton → WorkoutLoggerScreen → ExerciseCard → SetRow) is
// already 100% shared with Individual — untouched here.
export default function GymTrainingView({ plan, isFree = false, hasActiveWorkout, activeWorkoutDayLabel }: GymTrainingViewProps) {
  const tokens = resolveTokens('gym')
  const visibleDays = isFree ? plan.days.slice(0, 3) : plan.days

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-syne font-black text-2xl md:text-3xl text-white">{plan.plan_name}</h1>
          <p className="text-white/40 text-sm mt-1 max-w-xl">{plan.overview}</p>
        </div>
        <Link href="/member-dashboard/history" className="shrink-0">
          <Button variant="secondary" context="gym" size="sm">History</Button>
        </Link>
      </div>

      {hasActiveWorkout && activeWorkoutDayLabel && <ResumeWorkoutBanner dayLabel={activeWorkoutDayLabel} context="gym" />}

      <div className="space-y-4">
        {visibleDays.map(day => (
          <GymDayCard key={day.day} day={day} showStartButton={!hasActiveWorkout} />
        ))}
      </div>

      {isFree && (
        <Card context="gym" padding="lg" className="text-center" style={{ borderStyle: 'dashed', borderColor: `${tokens.accent}55` }}>
          <Lock size={20} className="mx-auto mb-2 text-white/40" aria-hidden="true" />
          <div className="text-white font-semibold mb-1">The rest of your week is locked</div>
          <p className="text-white/50 text-sm mb-4">This is a 3-day free preview. Subscribe to unlock your full weekly split, progression and personalised nutrition.</p>
          <Link href="/upgrade"><Button variant="primary" context="gym">Subscribe to unlock →</Button></Link>
        </Card>
      )}

      {!isFree && (plan.weekly_notes || plan.progression) && (
        <Card context="gym" style={{ background: `${tokens.accent}0D`, borderColor: `${tokens.accent}26` }}>
          {plan.weekly_notes && (
            <div className="mb-3">
              <div className="text-xs font-semibold uppercase tracking-wider mb-1" style={{ color: tokens.accent }}>Weekly notes</div>
              <p className="text-white/60 text-sm">{plan.weekly_notes}</p>
            </div>
          )}
          {plan.progression && (
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider mb-1" style={{ color: tokens.accent }}>Progression</div>
              <p className="text-white/60 text-sm">{plan.progression}</p>
            </div>
          )}
        </Card>
      )}
    </div>
  )
}

function GymDayCard({ day, showStartButton }: { day: GymTrainingDay; showStartButton?: boolean }) {
  const [expanded, setExpanded] = useState(false)
  const tokens = resolveTokens('gym')

  return (
    <Card context="gym" padding="none" className="overflow-hidden">
      <button type="button" onClick={() => setExpanded(e => !e)} className="w-full flex items-center justify-between px-5 py-4 text-left min-h-[56px]">
        <div>
          <div className="text-white font-syne font-bold text-sm">{day.day}</div>
          <div className="text-white/40 text-xs mt-0.5">{day.focus}</div>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {!expanded && <Chip context="gym">{day.exercises.length} exercise{day.exercises.length === 1 ? '' : 's'}</Chip>}
          <span className="text-white/30 text-xs">{expanded ? '−' : '+'}</span>
        </div>
      </button>

      {expanded && (
        <div className="px-5 pb-5 space-y-3" style={{ borderTop: `1px solid ${tokens.border}` }}>
          {day.warmup && (
            <p className="text-white/35 text-xs pt-4">
              <span className="text-white/50 font-medium">Warm-up: </span>{day.warmup}
            </p>
          )}

          {day.exercises.map((ex, i) => (
            <GymExerciseRow key={`${ex.exercise_id}-${i}`} exercise={ex} />
          ))}

          {day.cooldown && (
            <p className="text-white/35 text-xs">
              <span className="text-white/50 font-medium">Cool-down: </span>{day.cooldown}
            </p>
          )}
          {day.notes && (
            <div className="rounded-xl p-3 text-xs text-white/40 italic" style={{ background: tokens.surfaceSubtle }}>
              {day.notes}
            </div>
          )}
          {showStartButton && <StartDayWorkoutButton dayLabel={day.day} context="gym" />}
        </div>
      )}
    </Card>
  )
}

function GymExerciseRow({ exercise }: { exercise: GymExercisePrescription }) {
  const tokens = resolveTokens('gym')
  return (
    <div className="rounded-xl p-4" style={{ background: tokens.surfaceSubtle }}>
      <div className="flex items-center justify-between mb-1.5 gap-2">
        <span className="text-white text-sm font-medium">{exercise.name}</span>
        <span className="text-white/30 text-[11px] shrink-0">{exercise.sets} × {exercise.reps}</span>
      </div>
      <div className="flex flex-wrap items-center gap-2 mb-2">
        {exercise.muscle_group && <Chip context="gym" tone="accent">{exercise.muscle_group}</Chip>}
        <span className="text-white/30 text-[11px]">Rest {formatRest(exercise.rest_seconds)}</span>
      </div>
      {exercise.cue && <p className="text-white/45 text-xs leading-relaxed">{exercise.cue}</p>}
    </div>
  )
}

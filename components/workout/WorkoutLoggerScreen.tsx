'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import WorkoutTimer from './WorkoutTimer'
import ExerciseCard from './ExerciseCard'
import ConfirmSheet from './ConfirmSheet'
import WorkoutSummaryView from './WorkoutSummaryView'
import { resolveWorkoutColors, type WorkoutVisualContext } from './palette'
import { computeExerciseCounts, computeWorkoutSummary, resolveInitialExerciseIndex, type WorkoutSummaryData } from '@/lib/individual/workoutUi'
import type { WorkoutBundle, WorkoutExerciseWithSets, WorkoutSetRow, WorkoutSessionRow } from '@/lib/services/workout'

interface WorkoutLoggerScreenProps {
  initialBundle: WorkoutBundle
  previousPerformance: Record<string, WorkoutSetRow[]>
  context?: WorkoutVisualContext
}

const TRAINING_ROUTE: Record<WorkoutVisualContext, string> = {
  individual: '/individual/app/training',
  gym: '/member-dashboard/training',
}

// Part 3 — the focused active-workout screen. Orchestrates state only;
// every actual business rule (modality fields, row counts, elapsed time,
// counts, summary math) lives in lib/individual/workoutUi.ts so it's
// unit-testable without a browser. Phase 2E — this is the ONE shared logger
// for both Individual and Gym member workouts (Part 2's explicit "do not
// build a second workout logger"): `context` selects only the palette
// (resolveWorkoutColors), the API `context` field sent with every request
// (so the server resolves the right profile), and where "back to
// training"/abandon land — every other behavior is identical.
export default function WorkoutLoggerScreen({ initialBundle, previousPerformance, context = 'individual' }: WorkoutLoggerScreenProps) {
  const router = useRouter()
  const COLORS = resolveWorkoutColors(context)
  const [bundle, setBundle] = useState(initialBundle)
  const [currentIndex, setCurrentIndex] = useState(() => resolveInitialExerciseIndex(initialBundle.exercises))
  const [view, setView] = useState<'active' | 'summary'>('active')
  const [summary, setSummary] = useState<WorkoutSummaryData | null>(null)
  const [finishOpen, setFinishOpen] = useState(false)
  const [abandonOpen, setAbandonOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  const exercises = bundle.exercises
  const currentExercise = exercises[currentIndex]
  const counts = computeExerciseCounts(exercises)

  const handleSetSaved = (exerciseId: string, set: WorkoutSetRow) => {
    setBundle(b => ({
      ...b,
      exercises: b.exercises.map(e => {
        if (e.id !== exerciseId) return e
        const idx = e.sets.findIndex(s => s.set_number === set.set_number)
        const sets = idx === -1 ? [...e.sets, set] : e.sets.map((s, i) => (i === idx ? set : s))
        sets.sort((a, b2) => a.set_number - b2.set_number)
        return { ...e, sets }
      }),
    }))
  }

  const handleSetDeleted = (exerciseId: string, setId: string) => {
    setBundle(b => ({
      ...b,
      exercises: b.exercises.map(e => (e.id === exerciseId ? { ...e, sets: e.sets.filter(s => s.id !== setId) } : e)),
    }))
  }

  // Part 14 — after skip/complete, move naturally to the next pending
  // exercise (or stay put if none remain, e.g. the last one just finished).
  const handleExerciseResolved = (updated: WorkoutExerciseWithSets) => {
    const next = exercises.map(e => (e.id === updated.id ? updated : e))
    setBundle(b => ({ ...b, exercises: next }))
    setCurrentIndex(resolveInitialExerciseIndex(next))
  }

  const goPrev = () => setCurrentIndex(i => Math.max(0, i - 1))
  const goNext = () => setCurrentIndex(i => Math.min(exercises.length - 1, i + 1))

  const handleFinish = async () => {
    setBusy(true)
    try {
      const res = await fetch(`/api/workouts/${bundle.session.id}/complete`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ context }) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { toast.error(data.error || 'Could not finish workout'); return }
      const session = data.workout as WorkoutSessionRow
      setSummary(computeWorkoutSummary(exercises, bundle.session.started_at, session.completed_at ?? new Date().toISOString()))
      setBundle(b => ({ ...b, session }))
      setFinishOpen(false)
      setView('summary')
    } catch {
      toast.error('Could not finish workout — check your connection and try again')
    } finally {
      setBusy(false)
    }
  }

  const handleAbandon = async () => {
    setBusy(true)
    try {
      const res = await fetch(`/api/workouts/${bundle.session.id}/abandon`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ context }) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { toast.error(data.error || 'Could not end workout'); setBusy(false); return }
      toast.success('Saved to your history as abandoned.')
      router.push(TRAINING_ROUTE[context])
    } catch {
      toast.error('Could not end workout — check your connection and try again')
      setBusy(false)
    }
  }

  if (view === 'summary' && summary) {
    return <WorkoutSummaryView summary={summary} dayLabel={bundle.session.source_day_label} context={context} />
  }
  if (!currentExercise) return null

  return (
    <div className="max-w-2xl mx-auto pb-8">
      <div className="flex items-center justify-between mb-1 gap-3">
        <h1 className="font-syne font-black text-xl md:text-2xl text-white truncate">{bundle.session.source_day_label}</h1>
        <div className="text-white/60 text-sm font-medium shrink-0">
          <WorkoutTimer startedAt={bundle.session.started_at} />
        </div>
      </div>
      <p className="text-white/40 text-xs mb-5">{counts.completed + counts.skipped} of {counts.total} exercises done</p>

      <div className="flex items-center gap-2 mb-5">
        <button
          type="button" onClick={goPrev} disabled={currentIndex === 0} aria-label="Previous exercise"
          className="w-10 h-10 shrink-0 rounded-full flex items-center justify-center disabled:opacity-30"
          style={{ background: COLORS.card, border: `1px solid ${COLORS.cardBorder}`, color: 'white' }}
        >
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
        <div className="flex-1 min-w-0 text-center text-white/50 text-xs font-medium" aria-live="polite">
          Exercise {currentIndex + 1} of {exercises.length}
        </div>
        <button
          type="button" onClick={goNext} disabled={currentIndex === exercises.length - 1} aria-label="Next exercise"
          className="w-10 h-10 shrink-0 rounded-full flex items-center justify-center disabled:opacity-30"
          style={{ background: COLORS.card, border: `1px solid ${COLORS.cardBorder}`, color: 'white' }}
        >
          <ChevronRight size={18} aria-hidden="true" />
        </button>
      </div>

      <ExerciseCard
        sessionId={bundle.session.id}
        exercise={currentExercise}
        previousSets={previousPerformance[currentExercise.exercise_id ?? '']}
        context={context}
        onSetSaved={handleSetSaved}
        onSetDeleted={handleSetDeleted}
        onExerciseResolved={handleExerciseResolved}
      />

      <div className="flex flex-col sm:flex-row gap-2 mt-6">
        <button
          type="button" onClick={() => setFinishOpen(true)}
          className="flex-1 py-3.5 rounded-xl font-bold text-black text-sm min-h-[48px] order-1"
          style={{ background: COLORS.gradient }}
        >
          Finish Workout
        </button>
        <button
          type="button" onClick={() => setAbandonOpen(true)}
          className="flex-1 sm:flex-none sm:px-5 py-3.5 rounded-xl font-semibold text-sm min-h-[48px] order-2"
          style={{ background: 'transparent', border: `1px solid ${COLORS.cardBorder}`, color: 'rgb(var(--color-fg) / 0.5)' }}
        >
          End without completing
        </button>
      </div>

      <ConfirmSheet open={finishOpen} title="Finish workout?" confirmLabel="Finish Workout" loading={busy} context={context} onConfirm={handleFinish} onClose={() => setFinishOpen(false)}>
        <ul className="text-white/60 text-sm space-y-1.5">
          <li>{counts.completed} exercise{counts.completed === 1 ? '' : 's'} completed</li>
          <li>{counts.skipped} skipped</li>
          <li>{counts.pending} not yet done</li>
        </ul>
      </ConfirmSheet>

      <ConfirmSheet open={abandonOpen} title="End this workout?" confirmLabel="End Without Completing" danger loading={busy} context={context} onConfirm={handleAbandon} onClose={() => setAbandonOpen(false)}>
        <p className="text-white/50 text-sm leading-relaxed">
          This workout will be saved to your history as abandoned — nothing you&rsquo;ve logged will be lost, but it won&rsquo;t count as completed.
        </p>
      </ConfirmSheet>
    </div>
  )
}

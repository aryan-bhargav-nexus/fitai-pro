'use client'

import { useState } from 'react'
import toast from 'react-hot-toast'
import SetRow from './SetRow'
import ConfirmSheet from './ConfirmSheet'
import RestTimer from './RestTimer'
import { resolveWorkoutColors, type WorkoutVisualContext } from './palette'
import { modalityFields, computeVisibleSetNumbers, shouldCollapseRowOnDelete, primaryAssistantQuestion, SKIP_REASONS, type SkipReason } from '@/lib/individual/workoutUi'
import type { WorkoutExerciseWithSets, WorkoutSessionExerciseRow, WorkoutSetRow } from '@/lib/services/workout'
import VyraTrigger from '@/components/individual-app/VyraTrigger'
import { VYRA_NAME } from '@/lib/individual/vyra'
import { useAIChat } from '@/components/member/AIChatProvider'

interface ExerciseCardProps {
  sessionId: string
  exercise: WorkoutExerciseWithSets
  previousSets?: WorkoutSetRow[]
  context?: WorkoutVisualContext
  onSetSaved: (exerciseId: string, set: WorkoutSetRow) => void
  onSetDeleted: (exerciseId: string, setId: string) => void
  onExerciseResolved: (exercise: WorkoutExerciseWithSets) => void
}

// Phase 2E — the prescription snapshot has two possible shapes depending on
// which product it was started from (lib/services/workout.ts's
// ExercisePrescriptionSnapshot union): Individual's effort/progression/
// intent, or Gym's cue/muscle_group. `sets`/`reps`/`rest_seconds` are common
// to both. Never guessed — the presence of `effort` is what distinguishes
// them, matching the union's actual shape exactly.
function isIndividualPrescription(p: WorkoutExerciseWithSets['prescription']): p is WorkoutExerciseWithSets['prescription'] & { effort: string; progression: string; intent: string } {
  return 'effort' in p
}

export default function ExerciseCard({ sessionId, exercise, previousSets, context = 'individual', onSetSaved, onSetDeleted, onExerciseResolved }: ExerciseCardProps) {
  const COLORS = resolveWorkoutColors(context)
  const { showLoad, showReps, showDuration } = modalityFields(exercise.tracking_modality)
  const [desiredRowCount, setDesiredRowCount] = useState(exercise.prescription.sets)
  const [confirmDeleteSetNumber, setConfirmDeleteSetNumber] = useState<number | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [skipOpen, setSkipOpen] = useState(false)
  const [skipReason, setSkipReason] = useState<SkipReason | null>(null)
  const [actionBusy, setActionBusy] = useState(false)
  // Part J — a rest countdown after each logged set. `restKey` forces a
  // fresh RestTimer mount (and thus a fresh countdown anchor) every time a
  // set is saved; `null` hides it entirely (dismissed, or exercise resolved).
  const [restKey, setRestKey] = useState<number | null>(null)

  const loggedNumbers = exercise.sets.map(s => s.set_number)
  const visibleSetNumbers = computeVisibleSetNumbers(desiredRowCount, loggedNumbers, 0)
  const previousBySetNumber = new Map((previousSets ?? []).map(s => [s.set_number, s]))
  const resolved = exercise.status !== 'pending'
  const prescription = exercise.prescription
  const individualPrescription = isIndividualPrescription(prescription)

  const addSet = () => setDesiredRowCount(visibleSetNumbers.length + 1)

  // Starts (or restarts) the rest countdown after each set save, without
  // altering anything about how the set itself is logged/validated.
  const handleSetSaved = (set: WorkoutSetRow) => {
    onSetSaved(exercise.id, set)
    setRestKey(k => (k ?? 0) + 1)
  }

  const confirmDelete = async () => {
    if (confirmDeleteSetNumber == null) return
    const setNumber = confirmDeleteSetNumber
    const existing = exercise.sets.find(s => s.set_number === setNumber)
    if (existing) {
      setDeleting(true)
      try {
        const res = await fetch(`/api/workouts/sets/${existing.id}?context=${context}`, { method: 'DELETE' })
        if (!res.ok) {
          const data = await res.json().catch(() => ({}))
          toast.error(data.error || 'Could not delete set')
          setDeleting(false)
          return
        }
        onSetDeleted(exercise.id, existing.id)
      } catch {
        toast.error('Could not delete set — check your connection')
        setDeleting(false)
        return
      }
      setDeleting(false)
    }
    if (shouldCollapseRowOnDelete(setNumber, exercise.prescription.sets, visibleSetNumbers.length)) {
      setDesiredRowCount(setNumber - 1)
    }
    setConfirmDeleteSetNumber(null)
  }

  const handleComplete = async () => {
    setActionBusy(true)
    try {
      const res = await fetch(`/api/workouts/${sessionId}/exercises/${exercise.id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'complete', context }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { toast.error(data.error || 'Could not complete exercise'); return }
      setRestKey(null)
      // The route returns the plain session_exercise row (no nested sets) —
      // merge onto the existing sets-bearing exercise rather than replacing it.
      onExerciseResolved({ ...exercise, ...(data.exercise as WorkoutSessionExerciseRow) })
    } catch {
      toast.error('Could not complete exercise — check your connection')
    } finally {
      setActionBusy(false)
    }
  }

  const handleSkip = async () => {
    setActionBusy(true)
    try {
      const res = await fetch(`/api/workouts/${sessionId}/exercises/${exercise.id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'skip', reason: skipReason, context }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { toast.error(data.error || 'Could not skip exercise'); return }
      setRestKey(null)
      setSkipOpen(false)
      setSkipReason(null)
      onExerciseResolved({ ...exercise, ...(data.exercise as WorkoutSessionExerciseRow) })
    } catch {
      toast.error('Could not skip exercise — check your connection')
    } finally {
      setActionBusy(false)
    }
  }

  return (
    <div className="rounded-2xl p-4 sm:p-5" style={{ background: COLORS.card, border: `1px solid ${COLORS.cardBorder}` }}>
      <div className="flex items-start justify-between gap-3 mb-1">
        <h2 className="text-white font-syne font-bold text-lg leading-snug">{exercise.exercise_name}</h2>
        {resolved && (
          <span
            className="text-[10px] font-bold uppercase tracking-wide px-2 py-1 rounded-full shrink-0"
            style={{
              background: exercise.status === 'completed' ? 'rgb(var(--color-success) / 0.15)' : 'rgb(var(--color-warning) / 0.15)',
              color: exercise.status === 'completed' ? COLORS.emerald : 'rgb(var(--color-warning))',
            }}
          >
            {exercise.status}
          </span>
        )}
      </div>
      <p className="text-white/40 text-xs mb-1">
        {prescription.sets} sets × {prescription.reps} · Rest {prescription.rest_seconds}s{individualPrescription ? ` · ${prescription.effort}` : ''}
      </p>
      {individualPrescription && prescription.intent && <p className="text-white/30 text-xs leading-relaxed mb-4">{prescription.intent}</p>}
      {!individualPrescription && (prescription.cue || prescription.muscle_group) && (
        <p className="text-white/30 text-xs leading-relaxed mb-4">
          {prescription.muscle_group}{prescription.muscle_group && prescription.cue ? ' — ' : ''}{prescription.cue}
        </p>
      )}
      {exercise.status === 'skipped' && exercise.skipped_reason && (
        <p className="text-xs mb-4" style={{ color: 'rgb(var(--color-warning))' }}>Skipped — {exercise.skipped_reason}</p>
      )}

      {/* Phase 2F Part 2/14 — opened from an active exercise, the default
          question is always "How do I do [canonical name]?", never the old
          "equipment isn't available" default (that one stays put on the
          plan-viewing screen as a secondary suggestion). exercise.exercise_id
          is guaranteed for any startable session (Phase 2E.1), so this is
          never rendered against an undefined name. */}
      {context === 'individual' && exercise.exercise_id && (
        <div className="mb-4">
          <VyraTrigger
            prefill={primaryAssistantQuestion(exercise.exercise_name) ?? undefined}
            activeContext={{ surface: 'workout', sessionId, exerciseId: exercise.exercise_id }}
            label={`Ask ${VYRA_NAME}`}
            variant="subtle"
          />
        </div>
      )}
      {context === 'gym' && exercise.exercise_id && (
        <div className="mb-4">
          <AskAITrainerButton sessionId={sessionId} exerciseId={exercise.exercise_id} exerciseName={exercise.exercise_name} colorBlue={COLORS.blue} />
        </div>
      )}

      {restKey != null && !resolved && (
        <RestTimer key={restKey} seconds={prescription.rest_seconds} context={context} onDismiss={() => setRestKey(null)} />
      )}

      <div className="flex items-center gap-1.5 sm:gap-2 text-[10px] uppercase tracking-wide text-white/30 font-semibold px-0.5 mb-1">
        <span className="w-5 shrink-0">Set</span>
        <span className="flex-1">Previous</span>
        {showLoad && <span className="w-14 sm:w-16 text-center shrink-0">Kg</span>}
        {showReps && <span className="w-14 sm:w-16 text-center shrink-0">Reps</span>}
        {showDuration && <span className="w-14 sm:w-16 text-center shrink-0">Sec</span>}
        <span className="w-11 shrink-0" />
        <span className="w-9 shrink-0" />
      </div>

      <div className="divide-y" style={{ borderColor: COLORS.cardBorder }}>
        {visibleSetNumbers.map(n =>
          confirmDeleteSetNumber === n ? (
            <div key={n} className="flex items-center justify-between gap-3 py-2">
              <p className="text-white/60 text-xs">Delete set {n}?</p>
              <div className="flex gap-2 shrink-0">
                <button type="button" onClick={confirmDelete} disabled={deleting} className="px-3 py-2 rounded-lg text-xs font-semibold min-h-[36px]" style={{ background: 'rgb(var(--color-danger) / 0.15)', color: 'rgb(var(--color-danger))' }}>
                  {deleting ? 'Deleting…' : 'Delete'}
                </button>
                <button type="button" onClick={() => setConfirmDeleteSetNumber(null)} disabled={deleting} className="px-3 py-2 rounded-lg text-xs min-h-[36px]" style={{ color: COLORS.textFaint }}>
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <SetRow
              key={n}
              sessionId={sessionId}
              sessionExerciseId={exercise.id}
              modality={exercise.tracking_modality}
              setNumber={n}
              existingSet={exercise.sets.find(s => s.set_number === n)}
              previousSet={previousBySetNumber.get(n)}
              context={context}
              onSaved={handleSetSaved}
              onDeleteRequest={setNumber => setConfirmDeleteSetNumber(setNumber)}
            />
          ),
        )}
      </div>

      <button
        type="button"
        onClick={addSet}
        className="mt-3 text-xs font-semibold px-3 py-2.5 rounded-lg min-h-[40px]"
        style={{ color: COLORS.blue, background: 'rgb(var(--color-accent) / 0.08)' }}
      >
        + Add Set
      </button>

      <div className="flex gap-2 mt-5">
        <button
          type="button"
          onClick={() => setSkipOpen(true)}
          disabled={actionBusy || resolved}
          className="flex-1 py-3 rounded-xl text-sm font-semibold min-h-[48px] disabled:opacity-40"
          style={{ background: 'transparent', border: `1px solid ${COLORS.cardBorder}`, color: 'rgb(var(--color-fg) / 0.6)' }}
        >
          Skip
        </button>
        <button
          type="button"
          onClick={handleComplete}
          disabled={actionBusy || resolved}
          className="flex-1 py-3 rounded-xl text-sm font-bold text-black min-h-[48px] disabled:opacity-40"
          style={{ background: COLORS.gradient }}
        >
          Complete Exercise
        </button>
      </div>

      <ConfirmSheet
        open={skipOpen}
        title="Skip this exercise?"
        confirmLabel="Skip Exercise"
        loading={actionBusy}
        context={context}
        onConfirm={handleSkip}
        onClose={() => { setSkipOpen(false); setSkipReason(null) }}
      >
        <p className="text-white/40 text-xs mb-3">Why? (optional — helps you remember later)</p>
        <div className="flex flex-col gap-2">
          {SKIP_REASONS.map(reason => (
            <button
              key={reason}
              type="button"
              onClick={() => setSkipReason(r => (r === reason ? null : reason))}
              className="text-left px-3 py-3 rounded-lg text-sm min-h-[44px]"
              style={{
                background: skipReason === reason ? 'rgb(var(--color-accent) / 0.15)' : COLORS.card,
                border: `1px solid ${skipReason === reason ? COLORS.blue : COLORS.cardBorder}`,
                color: 'white',
              }}
            >
              {reason}
            </button>
          ))}
        </div>
      </ConfirmSheet>
    </div>
  )
}

// Phase 2F — Gym's equivalent of VyraTrigger. Only ever rendered when
// context === 'gym' (so AIChatProvider is guaranteed mounted — see
// app/member-dashboard/workout/page.tsx), kept as its own component so its
// useAIChat() call obeys the rules of hooks (ExerciseCard itself never
// calls both useVyra() and useAIChat() unconditionally).
function AskAITrainerButton({ sessionId, exerciseId, exerciseName, colorBlue }: { sessionId: string; exerciseId: string; exerciseName: string; colorBlue: string }) {
  const { openChat } = useAIChat()
  const question = primaryAssistantQuestion(exerciseName)
  return (
    <button
      type="button"
      onClick={() => openChat(question ?? undefined, { surface: 'workout', sessionId, exerciseId })}
      className="text-xs px-3 py-1.5 rounded-full font-medium"
      style={{ background: 'rgb(var(--color-accent) / 0.1)', border: `1px solid ${colorBlue}40`, color: colorBlue }}
    >
      Ask {VYRA_NAME}
    </button>
  )
}

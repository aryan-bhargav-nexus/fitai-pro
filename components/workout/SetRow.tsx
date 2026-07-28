'use client'

import { useState } from 'react'
import { Check, RotateCw, X } from 'lucide-react'
import { modalityFields, formatPerformance } from '@/lib/individual/workoutUi'
import type { TrackingModality, WorkoutSetRow } from '@/lib/services/workout'
import { resolveWorkoutColors, type WorkoutVisualContext } from './palette'
import LoadingSpinner from '@/components/ui/LoadingSpinner'

interface SetRowProps {
  sessionId: string
  sessionExerciseId: string
  modality: TrackingModality
  setNumber: number
  existingSet?: WorkoutSetRow
  previousSet?: WorkoutSetRow
  context?: WorkoutVisualContext
  onSaved: (set: WorkoutSetRow) => void
  onDeleteRequest: (setNumber: number) => void
}

const inputClass =
  'w-14 sm:w-16 h-11 rounded-lg text-center text-white text-sm bg-black/30 focus:outline-none disabled:opacity-50 shrink-0'

// Parts 5–8/10/11 — one row component for all four modalities (which
// fields render is a pure lookup, modalityFields), doubling as both the
// FIRST log (POST) and every subsequent edit (PATCH) of the same set: once
// `existingSet` is present, saving again edits it via the Phase 2C edit
// operation rather than re-logging. Phase 2E — `context` is sent on every
// save/edit call so the server resolves the correct (Individual vs Gym
// member) profile; defaults to 'individual' so the existing Individual call
// site needs no change.
export default function SetRow({ sessionId, sessionExerciseId, modality, setNumber, existingSet, previousSet, context = 'individual', onSaved, onDeleteRequest }: SetRowProps) {
  const COLORS = resolveWorkoutColors(context)
  const { showLoad, showReps, showDuration } = modalityFields(modality)
  const [load, setLoad] = useState(existingSet?.actual_load != null ? String(existingSet.actual_load) : '')
  const [reps, setReps] = useState(existingSet?.actual_reps != null ? String(existingSet.actual_reps) : '')
  const [duration, setDuration] = useState(existingSet?.actual_duration_seconds != null ? String(existingSet.actual_duration_seconds) : '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)

  const isSaved = !!existingSet && !dirty
  const markDirty = () => { setDirty(true); setError(null) }

  const save = async () => {
    if (saving) return // Part 10 — prevent accidental double submission.
    if (showLoad && load.trim() === '') { setError('Enter a weight'); return }
    if (showReps && reps.trim() === '') { setError('Enter reps'); return }
    if (showDuration && duration.trim() === '') { setError('Enter a time'); return }

    setSaving(true)
    setError(null)
    const payload = {
      setNumber,
      actualLoad: showLoad ? Number(load) : null,
      actualReps: showReps ? Number(reps) : null,
      actualDurationSeconds: showDuration ? Number(duration) : null,
      context,
    }
    try {
      const res = existingSet
        ? await fetch(`/api/workouts/sets/${existingSet.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
        : await fetch(`/api/workouts/${sessionId}/exercises/${sessionExerciseId}/sets`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        // Part 10 — keep entered values, show a clear retry state, never
        // pretend it saved.
        setError(data.error || 'Could not save — tap to retry')
        setSaving(false)
        return
      }
      setDirty(false)
      setSaving(false)
      onSaved(data.set as WorkoutSetRow)
    } catch {
      setError('Could not save — check your connection and tap to retry')
      setSaving(false)
    }
  }

  const buttonLabel = saving ? `Saving set ${setNumber}` : isSaved ? `Set ${setNumber} saved — tap to update` : `Save set ${setNumber}`

  return (
    // Phase 4A Step 14 — the control row is now flex-nowrap, never wrapping
    // mid-row on narrow phones: the "previous performance" text is the only
    // item without shrink-0, so it's the one thing that compresses (down to
    // its existing `truncate`) while every input/button keeps its exact
    // size and position. The error message moved out of this row entirely
    // (it previously relied on `basis-full` inside a flex-wrap container to
    // land on its own line — with nowrap that trick no longer applies) into
    // its own block below, so it can never end up sharing a wrapped row
    // with whichever inputs happened to overflow. Tracking-modality
    // fields/validation/save behavior are unchanged — layout only.
    <div className="py-2">
      <div className="flex flex-nowrap items-center gap-1.5 sm:gap-2">
        <span className="w-5 shrink-0 text-white/40 text-xs font-semibold text-center" aria-hidden="true">{setNumber}</span>
        <span className="flex-1 min-w-0 text-white/35 text-xs truncate">{formatPerformance(modality, previousSet)}</span>

        {showLoad && (
          <input
            type="number" inputMode="decimal" step="0.5" min="0" placeholder="kg"
            aria-label={`Set ${setNumber} weight in kilograms`}
            value={load} onChange={e => { setLoad(e.target.value); markDirty() }}
            disabled={saving}
            className={inputClass}
            style={{ border: `1px solid ${COLORS.cardBorder}` }}
          />
        )}
        {showReps && (
          <input
            type="number" inputMode="numeric" min="0" step="1" placeholder="reps"
            aria-label={`Set ${setNumber} reps`}
            value={reps} onChange={e => { setReps(e.target.value); markDirty() }}
            disabled={saving}
            className={inputClass}
            style={{ border: `1px solid ${COLORS.cardBorder}` }}
          />
        )}
        {showDuration && (
          <input
            type="number" inputMode="numeric" min="0" step="1" placeholder="sec"
            aria-label={`Set ${setNumber} duration in seconds`}
            value={duration} onChange={e => { setDuration(e.target.value); markDirty() }}
            disabled={saving}
            className={inputClass}
            style={{ border: `1px solid ${COLORS.cardBorder}` }}
          />
        )}

        <button
          type="button"
          onClick={save}
          disabled={saving}
          aria-label={buttonLabel}
          className="w-11 h-11 shrink-0 rounded-lg flex items-center justify-center"
          style={{
            background: isSaved ? 'rgba(16,185,129,0.15)' : COLORS.gradient,
            border: isSaved ? `1px solid ${COLORS.emerald}` : 'none',
            color: isSaved ? COLORS.emerald : '#000',
          }}
        >
          {saving ? <LoadingSpinner size={16} /> : isSaved ? <Check size={18} aria-hidden="true" /> : existingSet && dirty ? <RotateCw size={16} aria-hidden="true" /> : <Check size={18} aria-hidden="true" />}
        </button>

        <button
          type="button"
          onClick={() => onDeleteRequest(setNumber)}
          aria-label={`Delete set ${setNumber}`}
          className="w-9 h-11 shrink-0 flex items-center justify-center text-white/25"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      {error && (
        <p role="alert" className="text-[11px] pl-7 mt-1.5" style={{ color: '#F87171' }}>{error}</p>
      )}
    </div>
  )
}

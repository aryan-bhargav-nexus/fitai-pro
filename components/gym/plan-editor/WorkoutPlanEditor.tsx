'use client'

import { useMemo, useState } from 'react'
import { Plus, Trash2, ChevronUp, ChevronDown, ChevronRight } from 'lucide-react'
import { resolveBrandTokens, type BrandContext } from '@/lib/design/theme'

interface Exercise {
  name: string
  sets: number
  reps: string
  rest?: string
  rest_seconds?: number
  cue: string
  muscle_group?: string
}

interface Day {
  day: string
  focus: string
  warmup?: string
  exercises: Exercise[]
  cooldown?: string
  notes?: string
}

interface WorkoutPlan {
  plan_name?: string
  overview?: string
  days: Day[]
  weekly_notes?: string
  progression?: string
}

interface WorkoutPlanEditorProps {
  /** Stringified WorkoutPlan JSON — the exact shape WorkoutTab.tsx renders. */
  value: string
  onChange: (nextJson: string) => void
  context?: BrandContext
}

const emptyExercise: Exercise = { name: '', sets: 3, reps: '10', cue: '', rest_seconds: 60 }
const emptyDay = (n: number): Day => ({ day: `Day ${n}`, focus: '', exercises: [{ ...emptyExercise }] })

function fieldLabel(tokens: ReturnType<typeof resolveBrandTokens>) {
  return { className: 'block text-[11px] font-semibold uppercase tracking-wider mb-1.5', style: { color: tokens.textMuted } }
}

// Vytal V2 Milestone 3 — replaces the raw `<textarea>` JSON editor for
// workout plans with a structured, Notion/Linear-style day-accordion form.
// Serializes back to the exact WorkoutPlan shape WorkoutTab.tsx already
// parses (components/member/WorkoutTab.tsx) — zero backend/API change, only
// how the trainer edits the same JSON string.
export default function WorkoutPlanEditor({ value, onChange, context = 'gym' }: WorkoutPlanEditorProps) {
  const tokens = resolveBrandTokens(context)
  const label = fieldLabel(tokens)

  const parsed = useMemo<{ plan: WorkoutPlan | null; error: boolean }>(() => {
    if (!value.trim()) return { plan: { days: [] }, error: false }
    try {
      const p = JSON.parse(value)
      return { plan: { days: [], ...p } as WorkoutPlan, error: false }
    } catch {
      return { plan: null, error: true }
    }
  }, [value])

  const [expandedIndex, setExpandedIndex] = useState<number | null>(0)

  if (parsed.error || !parsed.plan) {
    // Fallback: the stored value isn't valid JSON (legacy/hand-edited data).
    // Never silently discard it — show it read-only with a clear notice
    // instead of crashing the structured form.
    return (
      <div className="rounded-xl p-4 text-sm" style={{ background: `${tokens.danger}0D`, border: `1px solid ${tokens.danger}33`, color: tokens.textSecondary }}>
        This plan&apos;s stored data isn&apos;t valid JSON, so it can&apos;t be opened in the structured editor. Contact support before making changes.
      </div>
    )
  }

  const plan = parsed.plan
  const update = (next: WorkoutPlan) => onChange(JSON.stringify(next, null, 2))

  const updateDay = (i: number, patch: Partial<Day>) => {
    const days = plan.days.slice()
    days[i] = { ...days[i], ...patch }
    update({ ...plan, days })
  }
  const updateExercise = (di: number, ei: number, patch: Partial<Exercise>) => {
    const days = plan.days.slice()
    const exercises = days[di].exercises.slice()
    exercises[ei] = { ...exercises[ei], ...patch }
    days[di] = { ...days[di], exercises }
    update({ ...plan, days })
  }
  const addExercise = (di: number) => {
    const days = plan.days.slice()
    days[di] = { ...days[di], exercises: [...days[di].exercises, { ...emptyExercise }] }
    update({ ...plan, days })
  }
  const removeExercise = (di: number, ei: number) => {
    const days = plan.days.slice()
    days[di] = { ...days[di], exercises: days[di].exercises.filter((_, i) => i !== ei) }
    update({ ...plan, days })
  }
  const moveExercise = (di: number, ei: number, dir: -1 | 1) => {
    const days = plan.days.slice()
    const exercises = days[di].exercises.slice()
    const target = ei + dir
    if (target < 0 || target >= exercises.length) return
    ;[exercises[ei], exercises[target]] = [exercises[target], exercises[ei]]
    days[di] = { ...days[di], exercises }
    update({ ...plan, days })
  }
  const addDay = () => {
    const days = [...plan.days, emptyDay(plan.days.length + 1)]
    update({ ...plan, days })
    setExpandedIndex(days.length - 1)
  }
  const removeDay = (i: number) => {
    update({ ...plan, days: plan.days.filter((_, idx) => idx !== i) })
    setExpandedIndex(null)
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label {...label}>Plan name</label>
          <input
            value={plan.plan_name || ''}
            onChange={e => update({ ...plan, plan_name: e.target.value })}
            className="w-full text-sm rounded-xl px-3 py-2.5 outline-none"
            style={{ background: tokens.surface, border: `1px solid ${tokens.border}`, color: tokens.textPrimary }}
          />
        </div>
        <div>
          <label {...label}>Overview</label>
          <input
            value={plan.overview || ''}
            onChange={e => update({ ...plan, overview: e.target.value })}
            className="w-full text-sm rounded-xl px-3 py-2.5 outline-none"
            style={{ background: tokens.surface, border: `1px solid ${tokens.border}`, color: tokens.textPrimary }}
          />
        </div>
      </div>

      <div className="space-y-2">
        {plan.days.map((day, di) => {
          const open = expandedIndex === di
          return (
            <div key={di} className="rounded-2xl overflow-hidden" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
              {/* A real <button> can't contain another interactive control
                  (the remove-day button below) without invalid/unreliable
                  HTML, so the row toggle is a div with an explicit button
                  role + keyboard handler instead of a real <button>. */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => setExpandedIndex(open ? null : di)}
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    setExpandedIndex(open ? null : di)
                  }
                }}
                aria-expanded={open}
                className="w-full flex items-center gap-3 px-4 py-3 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              >
                {open ? <ChevronDown size={16} style={{ color: tokens.textMuted }} /> : <ChevronRight size={16} style={{ color: tokens.textMuted }} />}
                <span className="text-sm font-semibold flex-1" style={{ color: tokens.textPrimary }}>
                  {day.day || `Day ${di + 1}`}{day.focus ? ` — ${day.focus}` : ''}
                </span>
                <span className="text-xs font-mono" style={{ color: tokens.textMuted }}>{day.exercises.length} exercise{day.exercises.length === 1 ? '' : 's'}</span>
                <button
                  type="button"
                  aria-label="Remove day"
                  onClick={e => { e.stopPropagation(); removeDay(di) }}
                  className="p-1.5 rounded-lg"
                  style={{ color: tokens.danger }}
                >
                  <Trash2 size={14} />
                </button>
              </div>

              {open && (
                <div className="px-4 pb-4 space-y-4" style={{ borderTop: `1px solid ${tokens.border}` }}>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4">
                    <div>
                      <label {...label}>Day label</label>
                      <input value={day.day} onChange={e => updateDay(di, { day: e.target.value })} className="w-full text-sm rounded-xl px-3 py-2 outline-none" style={{ background: tokens.background, border: `1px solid ${tokens.border}`, color: tokens.textPrimary }} />
                    </div>
                    <div>
                      <label {...label}>Focus</label>
                      <input value={day.focus} onChange={e => updateDay(di, { focus: e.target.value })} placeholder="e.g. Push, Legs, Full Body" className="w-full text-sm rounded-xl px-3 py-2 outline-none" style={{ background: tokens.background, border: `1px solid ${tokens.border}`, color: tokens.textPrimary }} />
                    </div>
                  </div>

                  <div className="space-y-2">
                    {day.exercises.map((ex, ei) => (
                      <div key={ei} className="rounded-xl p-3" style={{ background: tokens.background, border: `1px solid ${tokens.border}` }}>
                        <div className="flex items-start gap-2">
                          <div className="flex-1 grid grid-cols-2 sm:grid-cols-4 gap-2">
                            <input value={ex.name} onChange={e => updateExercise(di, ei, { name: e.target.value })} placeholder="Exercise name" className="col-span-2 sm:col-span-4 text-sm rounded-lg px-2.5 py-1.5 outline-none font-medium" style={{ background: tokens.surface, border: `1px solid ${tokens.border}`, color: tokens.textPrimary }} />
                            <input type="number" value={ex.sets} onChange={e => updateExercise(di, ei, { sets: Number(e.target.value) || 0 })} placeholder="Sets" className="text-xs rounded-lg px-2.5 py-1.5 outline-none" style={{ background: tokens.surface, border: `1px solid ${tokens.border}`, color: tokens.textSecondary }} />
                            <input value={ex.reps} onChange={e => updateExercise(di, ei, { reps: e.target.value })} placeholder="Reps" className="text-xs rounded-lg px-2.5 py-1.5 outline-none" style={{ background: tokens.surface, border: `1px solid ${tokens.border}`, color: tokens.textSecondary }} />
                            <input type="number" value={ex.rest_seconds ?? ''} onChange={e => updateExercise(di, ei, { rest_seconds: e.target.value ? Number(e.target.value) : undefined })} placeholder="Rest (s)" className="text-xs rounded-lg px-2.5 py-1.5 outline-none" style={{ background: tokens.surface, border: `1px solid ${tokens.border}`, color: tokens.textSecondary }} />
                            <input value={ex.cue} onChange={e => updateExercise(di, ei, { cue: e.target.value })} placeholder="Form cue" className="text-xs rounded-lg px-2.5 py-1.5 outline-none" style={{ background: tokens.surface, border: `1px solid ${tokens.border}`, color: tokens.textSecondary }} />
                          </div>
                          <div className="flex flex-col gap-1 shrink-0 pt-0.5">
                            <button type="button" onClick={() => moveExercise(di, ei, -1)} disabled={ei === 0} className="p-1 rounded disabled:opacity-30" style={{ color: tokens.textMuted }} aria-label="Move up"><ChevronUp size={14} /></button>
                            <button type="button" onClick={() => moveExercise(di, ei, 1)} disabled={ei === day.exercises.length - 1} className="p-1 rounded disabled:opacity-30" style={{ color: tokens.textMuted }} aria-label="Move down"><ChevronDown size={14} /></button>
                            <button type="button" onClick={() => removeExercise(di, ei)} className="p-1 rounded" style={{ color: tokens.danger }} aria-label="Remove exercise"><Trash2 size={14} /></button>
                          </div>
                        </div>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => addExercise(di)}
                      className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold"
                      style={{ border: `1px dashed ${tokens.border}`, color: tokens.textMuted }}
                    >
                      <Plus size={14} /> Add exercise
                    </button>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>

      <button
        type="button"
        onClick={addDay}
        className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-sm font-semibold"
        style={{ border: `1px dashed ${tokens.border}`, color: tokens.textSecondary }}
      >
        <Plus size={16} /> Add day
      </button>
    </div>
  )
}

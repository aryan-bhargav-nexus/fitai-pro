'use client'

import { useState } from 'react'
import ResumeWorkoutBanner from '@/components/workout/ResumeWorkoutBanner'
import StartDayWorkoutButton from '@/components/workout/StartDayWorkoutButton'
import { resolveBrandTokens, type BrandContext } from '@/lib/design/theme'

interface Exercise {
  name: string
  sets: number
  reps: string
  // Legacy free-text Gym plans carry `rest` as a display-ready string (e.g.
  // "150s"). Phase 2E.1's canonical gym_v1 plans carry `rest_seconds` as a
  // number instead (part of the same structured contract as exercise_id) —
  // both are supported here so this one renderer serves both plan
  // generations without a fork. exercise_id itself is deliberately not
  // declared/read here — it is never displayed (Part 10).
  rest?: string
  rest_seconds?: number
  cue: string
  muscle_group?: string
}

function formatRest(ex: Exercise): string {
  if (ex.rest_seconds != null) return `${ex.rest_seconds}s`
  return ex.rest ?? '—'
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

interface WorkoutTabProps {
  workoutPlan: string
  isFree?: boolean
  // Phase 2E Part 11 — Gym member workout-logging entry point. Deliberately
  // left `undefined` (never defaulted) unless the caller explicitly passes
  // them: the ONLY existing caller that doesn't is Individual's free-tier
  // taster render (app/individual/app/training/page.tsx via WorkoutTab
  // fallback), which must see zero behavior change — this whole section is
  // gated on `workoutTrackingEnabled !== undefined` below, so it only ever
  // renders for the Gym member dashboard, which is the one caller that
  // passes it (app/member-dashboard/MemberDashboardClient.tsx).
  hasActiveWorkout?: boolean
  activeWorkoutDayLabel?: string | null
  workoutTrackingEnabled?: boolean
  /** Which product's palette to render with — defaults to 'gym', matching
   *  every existing call site except Individual's free-tier taster
   *  fallback, which now passes 'individual' explicitly. */
  context?: BrandContext
}

export default function WorkoutTab({ workoutPlan, isFree = false, hasActiveWorkout, activeWorkoutDayLabel, workoutTrackingEnabled, context = 'gym' }: WorkoutTabProps) {
  const [completedDays, setCompletedDays] = useState<Set<string>>(new Set())
  const [expandedDay, setExpandedDay] = useState<string | null>(null)
  const tokens = resolveBrandTokens(context)

  let plan: WorkoutPlan | null = null
  try {
    plan = JSON.parse(workoutPlan)
  } catch {
    return (
      <div
        className="rounded-2xl p-6"
        style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}
      >
        <pre className="text-sm whitespace-pre-wrap leading-relaxed" style={{ color: tokens.textSecondary }}>{workoutPlan}</pre>
      </div>
    )
  }

  if (!plan || !plan.days) {
    return <div className="py-20 text-center" style={{ color: tokens.textMuted }}>No workout plan available.</div>
  }

  const toggleDay = (day: string) => {
    const next = new Set(completedDays)
    if (next.has(day)) next.delete(day); else next.add(day)
    setCompletedDays(next)
  }

  const showGymEntryPoint = workoutTrackingEnabled !== undefined

  return (
    <div className="space-y-4">
      {showGymEntryPoint && (
        hasActiveWorkout && activeWorkoutDayLabel ? (
          <ResumeWorkoutBanner dayLabel={activeWorkoutDayLabel} context="gym" />
        ) : !workoutTrackingEnabled ? (
          // Part 6 — LEGACY_GYM_PLAN safe blocked state. Never fuzzy-matches
          // exercise names or silently assigns tracking modalities; the
          // member must intentionally update their plan (via the existing
          // rescan/profile-update flow — Part 6's "reuse the EXISTING safe
          // Gym regeneration mechanism", never a new one-click "regenerate
          // workout only" action, which doesn't exist yet).
          <div className="rounded-2xl p-5 mb-2" style={{ background: `${tokens.warning}14`, border: `1px solid ${tokens.warning}40` }}>
            <div className="font-syne font-bold text-base mb-1" style={{ color: tokens.textPrimary }}>Workout tracking isn&rsquo;t available yet</div>
            <p className="text-sm mb-4" style={{ color: tokens.textSecondary }}>Update your workout plan to enable workout tracking — set logging, timers and resume all need your plan in the new format first.</p>
            <a href="/onboard?rescan=1" className="inline-block px-5 py-2.5 rounded-xl text-sm font-bold text-black" style={{ background: tokens.accentGradient }}>Update my plan →</a>
          </div>
        ) : null
      )}

      {/* Phase 2F Part 5 — same gate as StartDayWorkoutButton below: only
          the actual Gym member dashboard passes workoutTrackingEnabled, so
          this never appears on Individual's free-tier WorkoutTab fallback
          (which points nowhere near /member-dashboard). */}
      {showGymEntryPoint && workoutTrackingEnabled && (
        <div className="flex justify-end -mt-2 mb-2">
          <a href="/member-dashboard/history" className="text-xs font-medium px-3 py-1.5 rounded-full" style={{ background: `${tokens.accent}1A`, border: `1px solid ${tokens.accent}66`, color: tokens.accent }}>
            History
          </a>
        </div>
      )}

      {plan.plan_name && (
        <div
          className="rounded-2xl p-5 mb-6"
          style={{ background: `${tokens.accent}0F`, border: `1px solid ${tokens.accent}33` }}
        >
          <div className="font-syne font-bold text-lg mb-1" style={{ color: tokens.textPrimary }}>{plan.plan_name}</div>
          {plan.overview && <p className="text-sm leading-relaxed" style={{ color: tokens.textSecondary }}>{plan.overview}</p>}
        </div>
      )}

      {plan.days.map((day, i) => {
        const isComplete = completedDays.has(day.day)
        const isExpanded = expandedDay === day.day

        return (
          <div
            key={i}
            className="rounded-2xl overflow-hidden transition-all duration-300"
            style={{
              background: tokens.surface,
              border: `1px solid ${isComplete ? `${tokens.success}4D` : tokens.border}`,
              boxShadow: isComplete ? `0 0 20px ${tokens.success}0D` : 'none',
            }}
          >
            <div
              className="flex items-center justify-between p-5 cursor-pointer"
              onClick={() => setExpandedDay(isExpanded ? null : day.day)}
            >
              <div className="flex items-center gap-4">
                <button
                  onClick={e => { e.stopPropagation(); toggleDay(day.day) }}
                  className="w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all duration-200"
                  style={{
                    borderColor: isComplete ? tokens.success : tokens.textMuted,
                    background: isComplete ? tokens.success : 'transparent',
                  }}
                >
                  {isComplete && <span className="text-black text-xs font-bold">✓</span>}
                </button>
                <div>
                  <div className="font-syne font-bold" style={{ color: tokens.textPrimary }}>{day.day}</div>
                  <div className="text-sm" style={{ color: tokens.textMuted }}>{day.focus}</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs" style={{ color: tokens.textMuted }}>{day.exercises.length} exercises</span>
                <span
                  className="transition-transform duration-200"
                  style={{ color: tokens.textMuted, transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)' }}
                >
                  ▼
                </span>
              </div>
            </div>

            {isExpanded && (
              <div className="px-5 pb-5" style={{ borderTop: `1px solid ${tokens.border}` }}>
                {day.warmup && (
                  <div className="py-3">
                    <div className="text-xs font-semibold uppercase tracking-wider mb-1" style={{ color: tokens.textMuted }}>Warm Up</div>
                    <p className="text-sm" style={{ color: tokens.textSecondary }}>{day.warmup}</p>
                  </div>
                )}

                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr style={{ borderBottom: `1px solid ${tokens.border}` }}>
                        <th className="text-left pb-3 font-semibold text-xs uppercase tracking-wider pr-4" style={{ color: tokens.textMuted }}>Exercise</th>
                        <th className="text-center pb-3 font-semibold text-xs uppercase tracking-wider px-3" style={{ color: tokens.textMuted }}>Sets</th>
                        <th className="text-center pb-3 font-semibold text-xs uppercase tracking-wider px-3" style={{ color: tokens.textMuted }}>Reps</th>
                        <th className="text-center pb-3 font-semibold text-xs uppercase tracking-wider px-3" style={{ color: tokens.textMuted }}>Rest</th>
                        <th className="text-left pb-3 font-semibold text-xs uppercase tracking-wider pl-3" style={{ color: tokens.textMuted }}>Coaching Cue</th>
                      </tr>
                    </thead>
                    <tbody>
                      {day.exercises.map((ex, j) => (
                        <tr
                          key={j}
                          style={{ borderBottom: j < day.exercises.length - 1 ? `1px solid ${tokens.border}` : 'none' }}
                        >
                          <td className="py-3 pr-4">
                            <div className="font-medium" style={{ color: tokens.textPrimary }}>{ex.name}</div>
                            {ex.muscle_group && <div className="text-xs mt-0.5" style={{ color: tokens.textMuted }}>{ex.muscle_group}</div>}
                          </td>
                          <td className="py-3 px-3 text-center font-mono font-bold" style={{ color: tokens.accent }}>{ex.sets}</td>
                          <td className="py-3 px-3 text-center" style={{ color: tokens.textSecondary }}>{ex.reps}</td>
                          <td className="py-3 px-3 text-center text-xs" style={{ color: tokens.textMuted }}>{formatRest(ex)}</td>
                          <td className="py-3 pl-3 text-xs leading-relaxed max-w-xs" style={{ color: tokens.textMuted }}>{ex.cue}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {day.cooldown && (
                  <div className="pt-3 mt-3" style={{ borderTop: `1px solid ${tokens.border}` }}>
                    <div className="text-xs font-semibold uppercase tracking-wider mb-1" style={{ color: tokens.textMuted }}>Cool Down</div>
                    <p className="text-sm" style={{ color: tokens.textSecondary }}>{day.cooldown}</p>
                  </div>
                )}
                {day.notes && (
                  <div className="mt-3 p-3 rounded-xl text-xs italic" style={{ background: tokens.surfaceSubtle, color: tokens.textMuted }}>
                    📝 {day.notes}
                  </div>
                )}
                {showGymEntryPoint && workoutTrackingEnabled && !hasActiveWorkout && (
                  <StartDayWorkoutButton dayLabel={day.day} context="gym" />
                )}
              </div>
            )}
          </div>
        )
      })}

      {isFree && (
        <a href="/upgrade" className="block rounded-2xl p-6 text-center mt-2" style={{ background: tokens.surfaceSubtle, border: `1px dashed ${tokens.accent}59` }}>
          <div className="text-2xl mb-2">🔒</div>
          <div className="font-semibold mb-1" style={{ color: tokens.textPrimary }}>The rest of your week is locked</div>
          <div className="text-sm mb-4" style={{ color: tokens.textSecondary }}>This is a 3-day free preview. Subscribe to unlock your full weekly split, progression and personalised nutrition.</div>
          <span className="inline-block px-5 py-2.5 rounded-xl text-sm font-bold text-black" style={{ background: tokens.accentGradient }}>Subscribe to unlock →</span>
        </a>
      )}

      {!isFree && (plan.weekly_notes || plan.progression) && (
        <div
          className="rounded-2xl p-5 mt-4"
          style={{ background: `${tokens.accent}0D`, border: `1px solid ${tokens.accent}26` }}
        >
          {plan.weekly_notes && (
            <div className="mb-3">
              <div className="text-xs font-semibold uppercase tracking-wider mb-1" style={{ color: tokens.accent }}>Weekly Notes</div>
              <p className="text-sm" style={{ color: tokens.textSecondary }}>{plan.weekly_notes}</p>
            </div>
          )}
          {plan.progression && (
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider mb-1" style={{ color: tokens.accent }}>Progression</div>
              <p className="text-sm" style={{ color: tokens.textSecondary }}>{plan.progression}</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

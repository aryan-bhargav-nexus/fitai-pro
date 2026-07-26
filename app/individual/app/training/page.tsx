import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import WorkoutTab from '@/components/member/WorkoutTab'
import WorkoutBlockView from '@/components/individual-app/WorkoutBlockView'
import EmptyState from '@/components/individual-app/EmptyState'
import { safeParseIndividualWorkoutPlan } from '@/lib/individual/planSchema'
import { getActiveWorkout } from '@/lib/services/workout'

// Training — "What should I train, and why?" (Phase 0.3, Section 4). Phase 3
// upgrades this from a shared-format viewer to Vytal Individual's own
// Split A/B Training Intelligence view (WorkoutBlockView) whenever the
// stored plan carries `format: "individual_v1"`. Any plan without that
// discriminator — every existing Gym plan, every free-tier Individual
// 3-day-taster, and every pre-Phase-3 Individual plan — falls back to the
// original, unmodified WorkoutTab exactly as before. No plan is ever left
// unrenderable by this upgrade.
export default async function IndividualTrainingPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  // Phase 1B: profile + current plan in ONE round trip (same proven
  // `.eq('plans.is_current', true)` mechanism as Home — see that file's
  // comment for the full proof). The VYRA-edits query below stays
  // sequential: it genuinely needs `plan.id` as a WHERE-clause value, which
  // only exists once this query resolves.
  const { data: profile } = await supabase
    .from('profiles')
    .select('id, plan_tier, plans(id, workout_plan, generated_at)')
    .eq('user_id', user!.id)
    .eq('audience', 'individual')
    .eq('plans.is_current', true)
    .single()

  const plan = profile?.plans?.[0] ?? null
  const individualPlan = plan?.workout_plan ? safeParseIndividualWorkoutPlan(plan.workout_plan) : null

  // Phase 4 Part 21: a subtle "Updated with VYRA" indicator on any exercise
  // that is currently the result of a confirmed VYRA edit for this plan.
  let vyraEditedExerciseIds: Set<string> | undefined
  if (individualPlan && plan?.id) {
    const { data: edits } = await supabase
      .from('vyra_plan_edits')
      .select('new_value')
      .eq('plan_id', plan.id)
      .eq('change_type', 'replace_exercise')
    vyraEditedExerciseIds = new Set((edits || []).map(e => (e.new_value as { exercise_id?: string })?.exercise_id).filter((id): id is string => !!id))
  }

  // Phase 2D Part 2 — Start Workout / Resume Workout. Only meaningful for
  // the individual_v1 view (WorkoutBlockView); the legacy WorkoutTab
  // fallback below has no exercise_id/tracking_modality to snapshot from,
  // so Phase 2C's startWorkout doesn't support it.
  let hasActiveWorkout = false
  let activeWorkoutDayLabel: string | null = null
  if (individualPlan) {
    const active = await getActiveWorkout(supabase, user!.id, 'individual')
    if (active.ok && active.data) {
      hasActiveWorkout = true
      activeWorkoutDayLabel = active.data.session.source_day_label
    }
  }

  return (
    <div className="max-w-3xl" data-tour="training-overview">
      <div className="flex items-start justify-between gap-3 mb-1">
        <h1 className="font-syne font-black text-2xl md:text-3xl text-white">Training</h1>
        <Link href="/individual/app/training/history" className="text-xs font-medium px-3 py-1.5 rounded-full shrink-0 mt-1" style={{ background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.4)', color: '#3B82F6' }}>
          History
        </Link>
      </div>
      <p className="text-white/40 text-sm mb-8">What to train, and why.</p>

      {individualPlan && plan?.generated_at ? (
        <WorkoutBlockView
          plan={individualPlan}
          activationDate={plan.generated_at}
          vyraEditedExerciseIds={vyraEditedExerciseIds}
          hasActiveWorkout={hasActiveWorkout}
          activeWorkoutDayLabel={activeWorkoutDayLabel}
        />
      ) : plan?.workout_plan ? (
        <WorkoutTab workoutPlan={plan.workout_plan} isFree={(profile as { plan_tier?: string } | null)?.plan_tier === 'free'} />
      ) : (
        <EmptyState
          title="No training plan yet"
          description="Training Intelligence generates a plan once your profile, goals, and first body composition reading are in. Complete onboarding to get your first plan."
          action={{ label: 'Go to onboarding', href: '/individual/onboarding' }}
        />
      )}
    </div>
  )
}

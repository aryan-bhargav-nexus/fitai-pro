import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import WorkoutTab from '@/components/member/WorkoutTab'
import WorkoutBlockView from '@/components/individual-app/WorkoutBlockView'
import EmptyState from '@/components/ui/EmptyState'
import SectionHeader from '@/components/ui/SectionHeader'
import CoachTip from '@/components/ui/CoachTip'
import { safeParseIndividualWorkoutPlan } from '@/lib/individual/planSchema'
import { getActiveWorkout } from '@/lib/services/workout'

// Training â€” "What should I train, and why?" (Phase 0.3, Section 4). Phase 3
// upgrades this from a shared-format viewer to Vytal Individual's own
// Split A/B Training Intelligence view (WorkoutBlockView) whenever the
// stored plan carries `format: "individual_v1"`. Any plan without that
// discriminator â€” every existing Gym plan, every free-tier Individual
// 3-day-taster, and every pre-Phase-3 Individual plan â€” falls back to the
// original, unmodified WorkoutTab exactly as before. No plan is ever left
// unrenderable by this upgrade.
export default async function IndividualTrainingPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  // Phase 1B: profile + current plan in ONE round trip (same proven
  // `.eq('plans.is_current', true)` mechanism as Home â€” see that file's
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

  // Phase 2D Part 2 â€” Start Workout / Resume Workout. Only meaningful for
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
      <SectionHeader
        title="Training"
        description="What to train, and why."
        className="mb-8"
        action={(
          <Link href="/individual/app/training/history" className="text-xs font-medium px-3 py-1.5 rounded-full shrink-0" style={{ background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.4)', color: '#3B82F6' }}>
            History
          </Link>
        )}
      />

      {hasActiveWorkout && (
        <div className="mb-6">
          <CoachTip context="individual" title="Coach moment">
            You&apos;re mid-session — VYRA can explain any exercise, suggest a swap, or tell you why today&apos;s work fits your plan.
          </CoachTip>
        </div>
      )}

      {individualPlan && plan?.generated_at ? (
        <WorkoutBlockView
          plan={individualPlan}
          activationDate={plan.generated_at}
          vyraEditedExerciseIds={vyraEditedExerciseIds}
          hasActiveWorkout={hasActiveWorkout}
          activeWorkoutDayLabel={activeWorkoutDayLabel}
        />
      ) : plan?.workout_plan ? (
        <WorkoutTab workoutPlan={plan.workout_plan} isFree={(profile as { plan_tier?: string } | null)?.plan_tier === 'free'} context="individual" />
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

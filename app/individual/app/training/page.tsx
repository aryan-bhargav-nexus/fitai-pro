import { createClient } from '@/lib/supabase/server'
import WorkoutTab from '@/components/member/WorkoutTab'
import EmptyState from '@/components/individual-app/EmptyState'

// Training — "What should I train, and why?" (Phase 0.3, Section 4).
// Training Intelligence (Phase 0.2) — the module that will generate and
// adapt this plan — is Phase 2+ work. Phase 1 surfaces the plan that
// already exists from the shared generation pipeline (api/generate-plans,
// used identically by both products today) inside Individual's own shell,
// via the existing audience-neutral WorkoutTab renderer — not by reusing any
// Gym-dashboard layout or navigation.
export default async function IndividualTrainingPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: profile } = await supabase.from('profiles').select('id, plan_tier').eq('user_id', user!.id).single()
  const { data: plan } = profile
    ? await supabase.from('plans').select('workout_plan').eq('member_id', profile.id).eq('is_current', true).maybeSingle()
    : { data: null }

  return (
    <div className="max-w-3xl">
      <h1 className="font-syne font-black text-2xl md:text-3xl text-white mb-1">Training</h1>
      <p className="text-white/40 text-sm mb-8">What to train, and why.</p>

      {plan?.workout_plan ? (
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

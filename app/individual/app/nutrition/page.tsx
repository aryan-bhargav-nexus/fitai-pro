import { createClient } from '@/lib/supabase/server'
import NutritionTab from '@/components/member/NutritionTab'
import EmptyState from '@/components/individual-app/EmptyState'

// Nutrition — "What should I eat, and why?" (Phase 0.3, Section 4). Same
// Phase 1 scope note as Training: Nutrition Intelligence itself is Phase 2+;
// this surfaces the existing plan data inside Individual's own shell via the
// existing audience-neutral NutritionTab renderer.
export default async function IndividualNutritionPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: profile } = await supabase.from('profiles').select('id, plan_tier').eq('user_id', user!.id).single()
  const { data: plan } = profile
    ? await supabase.from('plans').select('nutrition_plan').eq('member_id', profile.id).eq('is_current', true).maybeSingle()
    : { data: null }

  return (
    <div className="max-w-3xl">
      <h1 className="font-syne font-black text-2xl md:text-3xl text-white mb-1">Nutrition</h1>
      <p className="text-white/40 text-sm mb-8">What to eat today, and why.</p>

      {plan?.nutrition_plan ? (
        <NutritionTab nutritionPlan={plan.nutrition_plan} />
      ) : (
        <EmptyState
          title="No nutrition plan yet"
          description="Nutrition Intelligence generates guidance once your profile, goals, and first body composition reading are in. Complete onboarding to get your first plan."
          action={{ label: 'Go to onboarding', href: '/individual/onboarding' }}
        />
      )}
    </div>
  )
}

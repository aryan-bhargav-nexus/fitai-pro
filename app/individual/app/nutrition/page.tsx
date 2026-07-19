import { createClient } from '@/lib/supabase/server'
import NutritionTab from '@/components/member/NutritionTab'
import NutritionPlanView from '@/components/individual-app/NutritionPlanView'
import EmptyState from '@/components/individual-app/EmptyState'
import { safeParseIndividualNutritionPlan } from '@/lib/individual/planSchema'

// Nutrition — "What should I eat, and why?" (Phase 0.3, Section 4). Phase 3
// upgrades this to Vytal Individual's own NutritionPlanView whenever the
// stored plan carries `format: "individual_v1"`; anything else (Gym plans,
// free-tier locked nutrition, pre-Phase-3 plans) falls back to the original
// NutritionTab unchanged.
export default async function IndividualNutritionPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: profile } = await supabase.from('profiles').select('id, plan_tier').eq('user_id', user!.id).single()
  const { data: plan } = profile
    ? await supabase.from('plans').select('nutrition_plan').eq('member_id', profile.id).eq('is_current', true).maybeSingle()
    : { data: null }

  const individualPlan = plan?.nutrition_plan ? safeParseIndividualNutritionPlan(plan.nutrition_plan) : null

  return (
    <div className="max-w-3xl">
      <h1 className="font-syne font-black text-2xl md:text-3xl text-white mb-1">Nutrition</h1>
      <p className="text-white/40 text-sm mb-8">What to eat, and why.</p>

      {individualPlan ? (
        <NutritionPlanView plan={individualPlan} />
      ) : plan?.nutrition_plan ? (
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

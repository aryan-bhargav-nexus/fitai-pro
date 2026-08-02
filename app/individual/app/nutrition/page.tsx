import { createClient } from '@/lib/supabase/server'
import NutritionTab from '@/components/member/NutritionTab'
import NutritionPlanView from '@/components/individual-app/NutritionPlanView'
import EmptyState from '@/components/ui/EmptyState'
import SectionHeader from '@/components/ui/SectionHeader'
import CoachTip from '@/components/ui/CoachTip'
import { safeParseIndividualNutritionPlan } from '@/lib/individual/planSchema'

// Nutrition â€” "What should I eat, and why?" (Phase 0.3, Section 4). Phase 3
// upgrades this to Vytal Individual's own NutritionPlanView whenever the
// stored plan carries `format: "individual_v1"`; anything else (Gym plans,
// free-tier locked nutrition, pre-Phase-3 plans) falls back to the original
// NutritionTab unchanged.
export default async function IndividualNutritionPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  // Phase 1B: profile + current plan in ONE round trip â€” same proven
  // mechanism as Home/Training. VYRA-edits stays sequential (needs plan.id).
  const { data: profile } = await supabase
    .from('profiles')
    .select('id, plan_tier, plans(id, nutrition_plan)')
    .eq('user_id', user!.id)
    .eq('audience', 'individual')
    .eq('plans.is_current', true)
    .single()

  const plan = profile?.plans?.[0] ?? null
  const individualPlan = plan?.nutrition_plan ? safeParseIndividualNutritionPlan(plan.nutrition_plan) : null

  let vyraEditedFoods: Set<string> | undefined
  if (individualPlan && plan?.id) {
    const { data: edits } = await supabase
      .from('vyra_plan_edits')
      .select('new_value')
      .eq('plan_id', plan.id)
      .eq('change_type', 'replace_meal_item')
    vyraEditedFoods = new Set((edits || []).map(e => (e.new_value as { food?: string })?.food).filter((f): f is string => !!f))
  }

  return (
    <div className="max-w-3xl" data-tour="nutrition-overview">
      <SectionHeader title="Nutrition" description="What to eat, and why." className="mb-8" />

      {(individualPlan || plan?.nutrition_plan) && (
        <div className="mb-6">
          <CoachTip context="individual" title="Coach moment">
            VYRA can explain why any meal fits your goals, or suggest a swap that keeps your macros on track.
          </CoachTip>
        </div>
      )}

      {individualPlan ? (
        <NutritionPlanView plan={individualPlan} vyraEditedFoods={vyraEditedFoods} />
      ) : plan?.nutrition_plan ? (
        <NutritionTab nutritionPlan={plan.nutrition_plan} context="individual" />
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

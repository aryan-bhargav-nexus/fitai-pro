import { memberStory } from '@/lib/home-story/memberStory'
import DemoMemberBadge from '../shared/DemoMemberBadge'
import { StaggerGroup, StaggerItem } from '../shared/StaggerReveal'

const DIET_LABELS: Record<string, string> = {
  vegetarian: 'Vegetarian', vegan: 'Vegan', eggetarian: 'Eggetarian', non_vegetarian: 'Non-Vegetarian',
}

// Controlled recreation of the real nutrition-plan shape (daily calories +
// macros + a couple of representative meals). No dietitian/medical claims.
//
// Website Phase 3.5: macros reveal together as a group, then meals cascade
// in after — mirroring the "structure first, specifics after" shape of the
// real product's plan generation.
export default function NutritionPlanMock() {
  const { plan, member } = memberStory
  const macros = [
    { label: 'Calories', value: `${plan.dailyCalories}` },
    { label: 'Protein', value: `${plan.proteinG}g` },
    { label: 'Carbs', value: `${plan.carbsG}g` },
    { label: 'Fats', value: `${plan.fatsG}g` },
  ]

  return (
    <div className="w-full max-w-md mx-auto rounded-2xl p-6" style={{ background: '#111', border: '1px solid #1a1a1a', boxShadow: '0 20px 60px rgba(0,0,0,0.4)' }}>
      <div className="flex items-center justify-between mb-1">
        <span className="text-white/30 text-[11px] uppercase tracking-widest">Nutrition Plan</span>
        <DemoMemberBadge />
      </div>
      <div className="text-white/60 text-sm mt-1 mb-5">{DIET_LABELS[member.dietaryPreference]} · {plan.nutritionOverview}</div>

      <StaggerGroup className="grid grid-cols-4 gap-2 mb-4">
        {macros.map(m => (
          <StaggerItem key={m.label} className="rounded-xl p-2.5 text-center" style={{ background: '#0a0a0a', border: '1px solid #1a1a1a' }}>
            <div className="font-mono text-white font-bold text-sm">{m.value}</div>
            <div className="text-white/30 text-[9px] mt-1 leading-tight">{m.label}</div>
          </StaggerItem>
        ))}
      </StaggerGroup>

      <StaggerGroup className="space-y-2">
        {plan.sampleMeals.map(m => (
          <StaggerItem key={m.meal} className="flex items-center justify-between rounded-lg px-3.5 py-2.5" style={{ background: '#0a0a0a', border: '1px solid #1a1a1a' }}>
            <span className="text-white/40 text-xs uppercase tracking-wider shrink-0 mr-3">{m.meal}</span>
            <span className="text-white/70 text-sm text-right">{m.description}</span>
          </StaggerItem>
        ))}
      </StaggerGroup>
    </div>
  )
}

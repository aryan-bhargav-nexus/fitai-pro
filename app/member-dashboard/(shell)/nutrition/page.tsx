import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { requireGymMemberProfile } from '@/lib/services/gymMemberAuth'
import NutritionTab from '@/components/member/NutritionTab'
import Paywall from '@/components/member/Paywall'
import Card from '@/components/ui/Card'
import Button from '@/components/ui/Button'

export default async function GymNutritionPage() {
  const supabase = createClient()
  const { profile } = await requireGymMemberProfile(supabase)

  const { data: plans } = await supabase.from('plans').select('*').eq('member_id', profile.id).eq('is_current', true).maybeSingle()
  const isFree = (profile as { plan_tier?: string } | null)?.plan_tier === 'free'

  if (!plans) {
    return (
      <Card context="gym" padding="lg" className="text-center">
        <div className="text-4xl mb-4">🧬</div>
        <h2 className="font-syne font-bold text-xl text-white mb-3">No plans yet</h2>
        <p className="text-white/40 mb-6">Complete your onboarding to generate your personalised plans.</p>
        <Link href="/onboard"><Button variant="primary" context="gym">Start Onboarding →</Button></Link>
      </Card>
    )
  }

  if (isFree) {
    return <Paywall title="Your nutrition plan is locked" desc="Personalised, allergen-safe nutrition is part of a subscription. Upgrade to unlock your full meal plan." context="gym" />
  }

  return <NutritionTab nutritionPlan={plans.nutrition_plan} />
}

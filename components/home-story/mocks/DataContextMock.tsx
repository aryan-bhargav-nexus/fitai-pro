'use client'

import { memberStory } from '@/lib/home-story/memberStory'
import DemoMemberBadge from '../shared/DemoMemberBadge'
import { StaggerGroup, StaggerItem } from '../shared/StaggerReveal'

// Arjun Journey Compression (3-beat pass) — Beat 1 "Data + Context". Replaces
// 4 separate full-detail scroll-steps (BCA, Assessment, Workout, Nutrition)
// with one compact summary card that reuses the exact same real fields those
// 4 mocks already read from memberStory — no data invented, no product
// capability removed from the site (BcaMock/AssessmentMock/WorkoutPlanMock/
// NutritionPlanMock remain in the repository, simply no longer part of this
// scroll sequence), just presented at a glance instead of 4 lengthy steps.
export default function DataContextMock() {
  const { member, bca, assessment, plan } = memberStory

  const rows = [
    { label: 'Body Composition', value: `InBody ${bca.inbodyScore} · ${bca.bodyFatPercentage}% body fat` },
    { label: 'Assessment', value: assessment.primaryFocusAreas },
    { label: 'Workout', value: plan.workoutFocus },
    { label: 'Nutrition', value: `${plan.dailyCalories} kcal · ${plan.proteinG}g protein` },
  ]

  return (
    <div className="w-full max-w-md mx-auto rounded-2xl p-6" style={{ background: '#111', border: '1px solid #1a1a1a', boxShadow: '0 20px 60px rgba(0,0,0,0.4)' }}>
      <div className="flex items-center justify-between mb-5">
        <span className="text-white/30 text-[11px] uppercase tracking-widest">Connected Member Context</span>
        <DemoMemberBadge />
      </div>
      <div className="text-white/70 text-sm mb-4">{member.name}</div>

      <StaggerGroup className="space-y-2.5" staggerChildren={0.1}>
        {rows.map(r => (
          <StaggerItem key={r.label} className="rounded-xl p-3" style={{ background: '#0a0a0a', border: '1px solid #1a1a1a' }}>
            <div className="text-white/30 text-[10px] uppercase tracking-wider mb-1">{r.label}</div>
            <div className="text-white text-sm font-medium leading-snug">{r.value}</div>
          </StaggerItem>
        ))}
      </StaggerGroup>
    </div>
  )
}

import { memberStory } from '@/lib/home-story/memberStory'
import DemoMemberBadge from '../shared/DemoMemberBadge'
import { StaggerGroup, StaggerItem } from '../shared/StaggerReveal'

// Controlled recreation of the real written fitness assessment — inspired
// by the "Fitness Status Overview / Primary Focus Areas / Goal Feasibility"
// structure the real product generates (app/api/generate-plans), trimmed
// to 3 short excerpts. No certification, diagnosis, or guaranteed-outcome
// language, per explicit instruction.
//
// Website Phase 3.5: the 3 rows reveal in sequence — the assessment reads
// as building up, not appearing as one static block.
export default function AssessmentMock() {
  const { assessment } = memberStory
  const rows = [
    { label: 'Status Overview', value: assessment.statusOverview },
    { label: 'Primary Focus Areas', value: assessment.primaryFocusAreas },
    { label: 'Goal Feasibility', value: assessment.goalFeasibility },
  ]

  return (
    <div className="w-full max-w-md mx-auto rounded-2xl p-6" style={{ background: '#111', border: '1px solid #1a1a1a', boxShadow: '0 20px 60px rgba(0,0,0,0.4)' }}>
      <div className="flex items-center justify-between mb-5">
        <span className="text-white/30 text-[11px] uppercase tracking-widest">Fitness Assessment</span>
        <DemoMemberBadge />
      </div>
      <StaggerGroup className="space-y-4">
        {rows.map(r => (
          <StaggerItem key={r.label}>
            <div className="text-[11px] font-semibold uppercase tracking-wider mb-1.5" style={{ color: '#22D3EE' }}>{r.label}</div>
            <p className="text-white/60 text-sm leading-relaxed">{r.value}</p>
          </StaggerItem>
        ))}
      </StaggerGroup>
    </div>
  )
}

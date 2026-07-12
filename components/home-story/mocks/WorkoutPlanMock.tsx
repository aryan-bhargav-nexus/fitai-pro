import { memberStory } from '@/lib/home-story/memberStory'
import DemoMemberBadge from '../shared/DemoMemberBadge'
import { StaggerGroup, StaggerItem } from '../shared/StaggerReveal'

// Controlled recreation of one representative training day — inspired by
// the real workout-plan JSON shape (day/focus/exercises with sets, reps,
// rest, cue). Deliberately shows one day, not the full weekly plan, per
// Part 17's "do not show the entire plan."
//
// Website Phase 3.5: exercises reveal progressively, one after another —
// reinforcing that this is a structured, ordered training block.
export default function WorkoutPlanMock() {
  const { plan } = memberStory

  return (
    <div className="w-full max-w-md mx-auto rounded-2xl p-6" style={{ background: '#111', border: '1px solid #1a1a1a', boxShadow: '0 20px 60px rgba(0,0,0,0.4)' }}>
      <div className="flex items-center justify-between mb-1">
        <span className="text-white/30 text-[11px] uppercase tracking-widest">Workout Plan</span>
        <DemoMemberBadge />
      </div>
      <div className="text-white font-syne font-bold text-lg mt-1 mb-1">{plan.workoutFocus}</div>
      <div className="text-white/40 text-xs mb-5">{plan.workoutName}</div>

      <StaggerGroup className="space-y-2.5">
        {plan.workoutExercises.map(ex => (
          <StaggerItem key={ex.name} className="rounded-xl p-3.5" style={{ background: '#0a0a0a', border: '1px solid #1a1a1a' }}>
            <div className="flex items-center justify-between mb-1">
              <span className="text-white text-sm font-medium">{ex.name}</span>
              <span className="font-mono text-xs text-white/50">{ex.sets} × {ex.reps}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-white/35 text-[11px]">{ex.cue}</span>
              <span className="text-white/30 text-[11px] shrink-0 ml-2">Rest {ex.rest}</span>
            </div>
          </StaggerItem>
        ))}
      </StaggerGroup>
    </div>
  )
}

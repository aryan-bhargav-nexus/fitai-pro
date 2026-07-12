import { memberStory } from '@/lib/home-story/memberStory'
import { priorityColor } from '@/lib/design/tokens'
import DemoMemberBadge from '../shared/DemoMemberBadge'

// Website Phase 6 — a small, recognizable callback to the Gym Owner
// Experience (Phase 5) and Trainer Intelligence (Phase 4), reused as the
// Great Zoom Out's one literal visual motif (Part 20: "reuse earlier
// visuals intelligently... simplified representations... not every full
// earlier component simultaneously"). Deliberately not a re-render of the
// full IntelligenceFeedMock/TrainerIntelligenceResolutionMock — just enough
// (name, Demo Member badge, priority) for a returning visitor to
// immediately recognize "this is what I was just looking at."
export default function GymOwnerRecapCard() {
  const { member, intelligenceCard } = memberStory
  const style = priorityColor[intelligenceCard.priorityLevel]

  return (
    <div
      className="w-full max-w-xs sm:max-w-sm rounded-2xl p-4 sm:p-5"
      style={{ background: '#111', border: '1px solid #1a1a1a', boxShadow: '0 20px 60px rgba(0,0,0,0.5)' }}
    >
      <div className="flex items-center justify-between mb-3">
        <span className="text-white/30 text-[10px] uppercase tracking-widest">Vytal Intelligence</span>
        <span className="text-[9px] px-1.5 py-0.5 rounded-full font-semibold tracking-wide uppercase" style={{ background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.3)', color: '#22D3EE' }}>
          Demo Preview
        </span>
      </div>
      <div className="flex items-center flex-wrap gap-2">
        <span className="font-semibold text-white text-sm">{member.name}</span>
        <DemoMemberBadge />
        <span
          className="text-[10px] px-2 py-0.5 rounded-full font-bold tracking-wider"
          style={{ background: style.bg, border: `1px solid ${style.border}`, color: style.text }}
        >
          {intelligenceCard.priorityLevel.toUpperCase()}
        </span>
      </div>
    </div>
  )
}

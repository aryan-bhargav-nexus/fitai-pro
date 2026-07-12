'use client'

import { memberStory } from '@/lib/home-story/memberStory'
import { priorityColor } from '@/lib/design/tokens'
import DemoMemberBadge from '../shared/DemoMemberBadge'
import { StaggerGroup, StaggerItem } from '../shared/StaggerReveal'
import { SECONDARY_MEMBERS } from '../hero/TrainerIntelligenceHeroMock'

// Website Phase 5 — a controlled recreation of the real "Vytal Intelligence"
// list (components/gym/IntelligenceFeed.tsx, shown under the Gym Dashboard's
// "Intelligence" tab). Reuses only fields/structure confirmed to exist in
// the real product during Phase 5's capability audit: a prioritized
// attention list (sorted highest priority first, exactly matching the real
// service's `priorityScore desc` ordering) followed by a separate "Positive
// Progress" group — the real product renders these as two distinct sections
// too, not one flat list.
//
// Uses only the 3 demo records already established elsewhere on this site —
// Arjun Mehta (lib/home-story/memberStory.ts) and Priya Shah / Rohan
// Kulkarni (SECONDARY_MEMBERS, exported from the Phase 2 Hero mockup and
// already reused in Phase 4's Perspective Switch) — no new fictional people
// were created for this phase.
export default function IntelligenceFeedMock() {
  const { member, signal, intelligenceCard } = memberStory
  const arjunStyle = priorityColor[intelligenceCard.priorityLevel]
  const positiveMember = SECONDARY_MEMBERS.find(m => m.priority === 'positive')
  const attentionMembers = SECONDARY_MEMBERS.filter(m => m.priority !== 'positive')

  return (
    <div className="w-full max-w-md mx-auto rounded-2xl p-5 sm:p-6" style={{ background: '#111', border: '1px solid #1a1a1a', boxShadow: '0 20px 60px rgba(0,0,0,0.4)' }}>
      <div className="flex items-center justify-between mb-1">
        <span className="font-syne font-bold text-white text-sm">Vytal Intelligence</span>
        <span className="text-[9px] px-1.5 py-0.5 rounded-full font-semibold tracking-wide uppercase" style={{ background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.3)', color: '#22D3EE' }}>
          Demo Preview
        </span>
      </div>
      <div className="text-white/40 text-xs mb-4">Members who may need your attention</div>

      <StaggerGroup className="space-y-2 mb-5" staggerChildren={0.15}>
        <StaggerItem
          className="rounded-xl p-3.5"
          style={{ background: 'rgba(59,130,246,0.05)', border: `1px solid ${arjunStyle.border}` }}
        >
          <div className="flex items-center flex-wrap gap-2 mb-1">
            <span className="font-semibold text-white text-sm">{member.name}</span>
            <DemoMemberBadge />
            <span
              className="text-[10px] px-2 py-0.5 rounded-full font-bold tracking-wider"
              style={{ background: arjunStyle.bg, border: `1px solid ${arjunStyle.border}`, color: arjunStyle.text }}
            >
              {intelligenceCard.priorityLevel.toUpperCase()}
            </span>
            <span className="text-[9px] px-2 py-0.5 rounded-full font-semibold tracking-wide uppercase ml-auto" style={{ background: 'rgba(34,211,238,0.1)', border: '1px solid rgba(34,211,238,0.3)', color: '#22D3EE' }}>
              Selected
            </span>
          </div>
          <div className="text-white/50 text-xs">{signal.primaryReasonLabel}</div>
        </StaggerItem>

        {attentionMembers.map(m => {
          const s = priorityColor[m.priority]
          return (
            <StaggerItem key={m.name} className="flex items-center justify-between rounded-lg px-3.5 py-2.5" style={{ background: '#0a0a0a', border: '1px solid #161616' }}>
              <span className="text-white/50 text-xs">{m.name}</span>
              <span className="flex items-center gap-2">
                <span className="text-white/30 text-[11px]">{m.reason}</span>
                <span className="text-[9px] px-1.5 py-0.5 rounded-full font-bold tracking-wider" style={{ background: s.bg, border: `1px solid ${s.border}`, color: s.text }}>
                  {m.priority.toUpperCase()}
                </span>
              </span>
            </StaggerItem>
          )
        })}
      </StaggerGroup>

      {positiveMember && (
        <div>
          <div className="text-white/25 text-[10px] uppercase tracking-wider mb-2">Positive Progress</div>
          <div className="flex items-center justify-between rounded-lg px-3.5 py-2.5" style={{ background: '#0a0a0a', border: '1px solid #161616' }}>
            <span className="text-white/50 text-xs">{positiveMember.name}</span>
            <span className="text-[9px] px-1.5 py-0.5 rounded-full font-bold tracking-wider" style={{ background: priorityColor.positive.bg, border: `1px solid ${priorityColor.positive.border}`, color: priorityColor.positive.text }}>
              {positiveMember.reason}
            </span>
          </div>
        </div>
      )}
    </div>
  )
}

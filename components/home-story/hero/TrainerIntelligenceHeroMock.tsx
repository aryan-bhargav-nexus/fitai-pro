'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { memberStory } from '@/lib/home-story/memberStory'
import { priorityColor } from '@/lib/design/tokens'
import DemoMemberBadge from '../shared/DemoMemberBadge'
import { StaggerGroup, StaggerItem } from '../shared/StaggerReveal'
import type { MockWorkflowStatus } from '../mocks/types'

// First controlled React product recreation (Website Phase 2, Part 10) —
// inspired by the real Trainer Intelligence Feed (components/gym/
// IntelligenceFeed.tsx: same dark card surface, the same PRIORITY_STYLE
// color language, the same "Recommended" callout shape) but intentionally
// simplified for marketing comprehension, not a full functional
// replication. Not coupled to the real component or its data-fetching —
// every field here is either static illustrative copy or comes from
// lib/home-story/memberStory.ts, never duplicated locally.

const WORKFLOW_LABEL: Record<MockWorkflowStatus, string> = {
  unreviewed: 'Unreviewed',
  acknowledged: 'Acknowledged',
  actioned: 'Actioned',
  dismissed: 'Dismissed',
}

// Subordinate context cards only — clearly fictional, deliberately shallow
// (Part 13: "do not create additional deep story data"). Never sourced from
// memberStory.ts, which is reserved for Arjun's continuous story. Exported
// so Website Phase 4's Perspective Switch can reuse these exact same two
// names/reasons rather than inventing new secondary demo members.
export const SECONDARY_MEMBERS: { name: string; priority: 'medium' | 'low' | 'positive'; reason: string }[] = [
  { name: 'Priya Shah', priority: 'medium', reason: 'Attendance Declining' },
  { name: 'Rohan Kulkarni', priority: 'positive', reason: 'Positive Consistency' },
]

export default function TrainerIntelligenceHeroMock() {
  const reduceMotion = useReducedMotion()
  const style = priorityColor[memberStory.intelligenceCard.priorityLevel]

  return (
    <motion.div
      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 16 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: reduceMotion ? 0.4 : 0.7, delay: 0.5, ease: 'easeOut' }}
      className="w-full max-w-lg mx-auto lg:mx-0 rounded-2xl p-5 sm:p-6 relative"
      style={{ background: '#111', border: '1px solid #1a1a1a', boxShadow: '0 20px 60px rgba(0,0,0,0.5)' }}
      aria-label="Illustrative Trainer Intelligence product preview"
    >
      {/* Secondary cards, stacked subtly behind the primary card */}
      <div
        aria-hidden="true"
        className="hidden sm:block absolute -right-3 -bottom-3 w-[92%] h-full rounded-2xl -z-10"
        style={{ background: '#0a0a0a', border: '1px solid #161616' }}
      />
      <div
        aria-hidden="true"
        className="hidden sm:block absolute -right-6 -bottom-6 w-[84%] h-full rounded-2xl -z-20"
        style={{ background: '#080808', border: '1px solid #131313' }}
      />

      <div className="flex items-center justify-between mb-5 gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-syne font-bold text-white text-base">Trainer Intelligence</span>
            {/* Panel-level disclosure covering every card shown below —
                deliberately once, not repeated per name (Part 5). */}
            <span className="text-[9px] px-1.5 py-0.5 rounded-full font-semibold tracking-wide uppercase" style={{ background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.3)', color: '#22D3EE' }}>
              Demo Preview
            </span>
          </div>
          <div className="text-white/40 text-xs mt-0.5">Members who may need your attention</div>
        </div>
        <div className="text-right shrink-0">
          <div className="font-mono font-black text-xl" style={{ color: '#3B82F6' }}>4</div>
          <div className="text-white/30 text-[10px] uppercase tracking-wider">Need attention</div>
        </div>
      </div>

      {/* Primary featured member — Arjun */}
      <motion.div
        whileHover={reduceMotion ? undefined : { y: -2, borderColor: 'rgba(59,130,246,0.3)' }}
        className="rounded-xl p-4 mb-3"
        style={{ background: '#0a0a0a', border: '1px solid #1a1a1a' }}
      >
        <div className="flex items-center flex-wrap gap-2 mb-2">
          <span className="font-semibold text-white text-sm">{memberStory.member.name}</span>
          <DemoMemberBadge />
          <span
            className="text-[10px] px-2 py-0.5 rounded-full font-bold tracking-wider"
            style={{ background: style.bg, border: `1px solid ${style.border}`, color: style.text }}
          >
            {memberStory.intelligenceCard.priorityLevel.toUpperCase()}
          </span>
          <span className="text-[10px] px-2 py-0.5 rounded-full font-mono" style={{ background: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.4)' }}>
            {WORKFLOW_LABEL[memberStory.intelligenceCard.workflowStatus]}
          </span>
        </div>
        <div className="text-white/85 text-sm font-medium mb-1">{memberStory.signal.primaryReasonLabel}</div>
        <p className="text-white/45 text-xs leading-relaxed mb-3">{memberStory.signal.evidenceSentence}</p>

        <div className="rounded-lg p-2.5 text-xs" style={{ background: '#111', border: '1px solid #1a1a1a' }}>
          <span className="text-white/30 uppercase tracking-wider font-semibold mr-2">Recommended</span>
          <span className="text-white/70">{memberStory.signal.recommendedAction}</span>
        </div>

        <div className="flex flex-wrap gap-2 mt-3">
          <span className="px-3 py-1.5 rounded-lg text-[11px] font-semibold" style={{ background: 'rgba(59,130,246,0.08)', border: '1px solid rgba(59,130,246,0.25)', color: '#3B82F6' }}>
            Acknowledge
          </span>
          <span className="px-3 py-1.5 rounded-lg text-[11px] font-bold text-black" style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)' }}>
            Mark Actioned
          </span>
          <span className="px-3 py-1.5 rounded-lg text-[11px] font-semibold" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid #1a1a1a', color: 'rgba(255,255,255,0.4)' }}>
            Dismiss
          </span>
        </div>
      </motion.div>

      {/* Subordinate members — minimal, no deep evidence. Website Phase
          3.5: a light stagger so these read as a list building up behind
          the primary card, rather than appearing all at once. */}
      <StaggerGroup className="space-y-2">
        {SECONDARY_MEMBERS.map(m => {
          const s = priorityColor[m.priority]
          return (
            <StaggerItem key={m.name} className="flex items-center justify-between rounded-lg px-3 py-2" style={{ background: '#0a0a0a', border: '1px solid #161616' }}>
              <span className="text-white/60 text-xs">{m.name}</span>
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
    </motion.div>
  )
}

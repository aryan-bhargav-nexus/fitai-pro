'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { memberStory } from '@/lib/home-story/memberStory'
import { priorityColor } from '@/lib/design/tokens'
import DemoMemberBadge from '../shared/DemoMemberBadge'

// Website Phase 4 — the richer, resolved Trainer Intelligence recreation.
// Faithful to the real card architecture in components/gym/
// IntelligenceFeed.tsx's IntelligenceCard: member name + priority badge +
// workflow-status pill, a primary-reason line, an evidence sentence, a
// "Recommended" callout, then workflow actions. Every field below reads
// directly from lib/home-story/memberStory.ts — nothing here is invented,
// and it was cross-checked against lib/intelligence/config.ts +
// lib/intelligence/prioritization.ts during Phase 4's product-capability
// audit (see the Phase 4 report's Section 3-6).
//
// Workflow actions are rendered as static, decorative demonstration chips
// (`<span>`, not `<button>`) — the exact same non-interactive pattern the
// Phase 2 Hero mockup already established — so no false affordance is
// implied by a marketing recreation.
const WORKFLOW_LABEL: Record<string, string> = {
  unreviewed: 'Unreviewed',
  acknowledged: 'Acknowledged',
  actioned: 'Actioned',
  dismissed: 'Dismissed',
}

const D = {
  header: 0,
  priority: 0.15,
  reason: 0.35,
  evidence: 0.55,
  recommended: 0.85,
  workflow: 1.1,
  caption: 1.3,
}

export default function TrainerIntelligenceResolutionMock() {
  const reduceMotion = useReducedMotion()
  const { member, signal, intelligenceCard } = memberStory
  const style = priorityColor[intelligenceCard.priorityLevel]

  const reveal = (delay: number) => reduceMotion
    ? { initial: { opacity: 0 }, whileInView: { opacity: 1 }, viewport: { once: true, margin: '-60px' }, transition: { duration: 0.3 } }
    : { initial: { opacity: 0, y: 12 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-60px' }, transition: { duration: 0.5, delay } }

  return (
    <div
      className="w-full max-w-lg mx-auto rounded-2xl p-5 sm:p-6"
      style={{ background: '#111', border: '1px solid #1a1a1a', boxShadow: '0 20px 60px rgba(0,0,0,0.5)' }}
      aria-label="Illustrative resolved Trainer Intelligence preview"
    >
      <motion.div {...reveal(D.header)} className="flex items-center justify-between mb-4">
        <span className="text-white/30 text-[11px] uppercase tracking-widest">Trainer Intelligence</span>
        <DemoMemberBadge />
      </motion.div>

      <motion.div {...reveal(D.header)} className="flex items-center flex-wrap gap-2 mb-3">
        <span className="font-syne font-bold text-white text-base">{member.name}</span>
      </motion.div>

      <motion.div {...reveal(D.priority)} className="flex items-center flex-wrap gap-2 mb-4">
        <span
          className="text-[10px] px-2.5 py-1 rounded-full font-bold tracking-wider"
          style={{ background: style.bg, border: `1px solid ${style.border}`, color: style.text }}
        >
          {intelligenceCard.priorityLevel.toUpperCase()}
        </span>
        <span className="text-[10px] px-2.5 py-1 rounded-full font-mono" style={{ background: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.4)' }}>
          {WORKFLOW_LABEL[intelligenceCard.workflowStatus]}
        </span>
      </motion.div>

      <motion.div {...reveal(D.reason)} className="text-white/85 text-base font-medium mb-2">
        {signal.primaryReasonLabel}
      </motion.div>

      <motion.p {...reveal(D.evidence)} className="text-white/50 text-sm leading-relaxed mb-4">
        {signal.evidenceSentence}
      </motion.p>

      <motion.div {...reveal(D.recommended)} className="rounded-xl p-3.5 mb-4" style={{ background: '#0a0a0a', border: '1px solid #1a1a1a' }}>
        <div className="text-white/30 uppercase tracking-wider font-semibold text-[10px] mb-1.5">Recommended</div>
        <p className="text-white/75 text-sm leading-relaxed">{signal.recommendedAction}</p>
      </motion.div>

      <motion.div {...reveal(D.workflow)}>
        <div className="flex flex-wrap gap-2 mb-2">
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
        <p className="text-white/25 text-[11px]">Vytal recommends. The trainer decides.</p>
      </motion.div>

      <motion.p {...reveal(D.caption)} className="text-white/20 text-[11px] mt-5 pt-4 text-center" style={{ borderTop: '1px solid #1a1a1a' }}>
        This is the same Trainer Intelligence shown at the top of this page — now you&rsquo;ve seen how Vytal got here.
      </motion.p>
    </div>
  )
}

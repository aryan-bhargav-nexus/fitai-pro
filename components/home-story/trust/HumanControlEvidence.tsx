'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { memberStory } from '@/lib/home-story/memberStory'
import { priorityColor } from '@/lib/design/tokens'
import DemoMemberBadge from '../shared/DemoMemberBadge'

// Website Phase 8 — product evidence for "Will Vytal replace my trainers?"
// Reuses the exact real fields already verified accurate in Phase 4/5
// (lib/intelligence/prioritization.ts, lib/services/trainerIntelligence.ts)
// — no new claims, just the same signal shown once more specifically to
// make the human-control principle explicit and visible.
export default function HumanControlEvidence() {
  const reduceMotion = useReducedMotion()
  const { member, signal, intelligenceCard } = memberStory
  const style = priorityColor[intelligenceCard.priorityLevel]

  const reveal = (delay: number) => reduceMotion
    ? { initial: { opacity: 0 }, whileInView: { opacity: 1 }, viewport: { once: true, margin: '-60px' }, transition: { duration: 0.3 } }
    : { initial: { opacity: 0, y: 10 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-60px' }, transition: { duration: 0.4, delay } }

  return (
    <div className="w-full rounded-2xl p-5" style={{ background: '#111', border: '1px solid #1a1a1a' }}>
      <div className="flex items-center justify-between mb-4">
        <span className="font-semibold text-white text-sm">{member.name}</span>
        <DemoMemberBadge />
      </div>

      <motion.div {...reveal(0)} className="flex items-center gap-2 mb-3">
        <span className="text-[10px] px-2 py-0.5 rounded-full font-bold tracking-wider" style={{ background: style.bg, border: `1px solid ${style.border}`, color: style.text }}>
          {intelligenceCard.priorityLevel.toUpperCase()}
        </span>
        <span className="text-white/70 text-sm">{signal.primaryReasonLabel}</span>
      </motion.div>

      <motion.div {...reveal(0.15)} className="rounded-xl p-3 mb-4" style={{ background: '#0a0a0a', border: '1px solid #1a1a1a' }}>
        <div className="text-white/30 uppercase tracking-wider font-semibold text-[10px] mb-1.5">Recommended</div>
        <p className="text-white/70 text-xs leading-relaxed">{signal.recommendedAction}</p>
      </motion.div>

      <motion.div {...reveal(0.3)} className="flex flex-wrap gap-2 mb-2">
        <span className="px-3 py-1.5 rounded-lg text-[11px] font-semibold" style={{ background: 'rgba(59,130,246,0.08)', border: '1px solid rgba(59,130,246,0.25)', color: '#3B82F6' }}>Acknowledge</span>
        <span className="px-3 py-1.5 rounded-lg text-[11px] font-bold text-black" style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)' }}>Mark Actioned</span>
        <span className="px-3 py-1.5 rounded-lg text-[11px] font-semibold" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid #1a1a1a', color: 'rgba(255,255,255,0.4)' }}>Dismiss</span>
      </motion.div>
      <motion.p {...reveal(0.45)} className="text-white/25 text-[11px]">Vytal recommends. The trainer decides.</motion.p>
    </div>
  )
}

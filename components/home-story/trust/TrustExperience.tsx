'use client'

import { useState } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { TRUST_OBJECTIONS, type ObjectionId } from '@/lib/home-story/trustStory'
import HumanControlEvidence from './HumanControlEvidence'
import ExplainabilityEvidence from './ExplainabilityEvidence'
import AIBoundariesEvidence from './AIBoundariesEvidence'
import MemberDataEvidence from './MemberDataEvidence'

// Website Phase 8 — the objection-resolution experience. A genuinely
// working, keyboard-accessible tab selector (plain <button>s with a clear
// selected state — the same simple pattern already established by
// IntelligenceFeed.tsx's FILTER_PILLS, not a from-scratch ARIA tab widget)
// switching between 4 audited objections. Motion is deliberately calm: a
// single AnimatePresence crossfade per switch, no bounce, no large
// transform — reinforcing confidence rather than spectacle (Part 25).
const EVIDENCE: Record<ObjectionId, React.ComponentType> = {
  'human-control': HumanControlEvidence,
  explainability: ExplainabilityEvidence,
  'ai-boundaries': AIBoundariesEvidence,
  'member-data': MemberDataEvidence,
}

export default function TrustExperience() {
  const [selected, setSelected] = useState<ObjectionId>('human-control')
  const reduceMotion = useReducedMotion()
  const active = TRUST_OBJECTIONS.find(o => o.id === selected) ?? TRUST_OBJECTIONS[0]
  const Evidence = EVIDENCE[selected]

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex flex-wrap justify-center gap-2 mb-8">
        {TRUST_OBJECTIONS.map(o => (
          <button
            key={o.id}
            onClick={() => setSelected(o.id)}
            aria-pressed={selected === o.id}
            className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-200 text-left"
            style={{
              background: selected === o.id ? 'linear-gradient(135deg, #3B82F6, #22D3EE)' : '#111',
              color: selected === o.id ? '#000' : 'rgba(255,255,255,0.6)',
              border: selected === o.id ? 'none' : '1px solid #1a1a1a',
            }}
          >
            {o.question}
          </button>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-6 md:gap-10 items-start">
        <AnimatePresence mode="wait">
          <motion.div
            key={`copy-${selected}`}
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: 0.35 }}
          >
            <h3 className="font-syne font-bold text-white text-xl sm:text-2xl leading-snug mb-3">{active.question}</h3>
            <p className="text-white/50 text-sm sm:text-base leading-relaxed">{active.shortAnswer}</p>
          </motion.div>
        </AnimatePresence>

        <AnimatePresence mode="wait">
          <motion.div
            key={`evidence-${selected}`}
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: 0.35 }}
          >
            <Evidence />
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}

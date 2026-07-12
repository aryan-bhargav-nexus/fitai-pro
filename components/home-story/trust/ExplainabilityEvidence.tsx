'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { memberStory } from '@/lib/home-story/memberStory'

// Website Phase 8 — product evidence for "How do I know why something was
// flagged?" The 4-step Signal -> Why -> Evidence -> Recommended Action
// sequence, using the exact real fields already verified in Phase 4
// (lib/intelligence/prioritization.ts's formatSignalEvidence() and
// SIGNAL_TYPE_LABELS). Deliberately does not claim universal AI
// explainability beyond this specific architecture (Part 13).
export default function ExplainabilityEvidence() {
  const reduceMotion = useReducedMotion()
  const { signal, intelligenceCard } = memberStory

  const steps = [
    { label: 'Signal', value: intelligenceCard.priorityLevel.toUpperCase() + ' priority' },
    { label: 'Why', value: signal.primaryReasonLabel },
    { label: 'Evidence', value: signal.evidenceSentence },
    { label: 'Recommended action', value: signal.recommendedAction },
  ]

  const reveal = (delay: number) => reduceMotion
    ? { initial: { opacity: 0 }, whileInView: { opacity: 1 }, viewport: { once: true, margin: '-60px' }, transition: { duration: 0.3 } }
    : { initial: { opacity: 0, x: -10 }, whileInView: { opacity: 1, x: 0 }, viewport: { once: true, margin: '-60px' }, transition: { duration: 0.4, delay } }

  return (
    <div className="w-full rounded-2xl p-5" style={{ background: '#111', border: '1px solid #1a1a1a' }}>
      <div className="relative">
        {!reduceMotion && (
          <motion.div
            aria-hidden="true"
            className="absolute left-[7px] top-2 bottom-2 w-px origin-top"
            style={{ background: 'linear-gradient(180deg, #3B82F6, #22D3EE)' }}
            initial={{ scaleY: 0 }}
            whileInView={{ scaleY: 1 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.9, ease: 'easeInOut' }}
          />
        )}
        <div className="space-y-4">
          {steps.map((s, i) => (
            <motion.div key={s.label} {...reveal(i * 0.15)} className="relative pl-6">
              <span aria-hidden="true" className="absolute left-0 top-1 w-[15px] h-[15px] rounded-full" style={{ background: '#0a0a0a', border: '2px solid #3B82F6' }} />
              <div className="text-[10px] font-bold uppercase tracking-widest mb-1" style={{ color: '#22D3EE' }}>{s.label}</div>
              <p className="text-white/70 text-xs sm:text-sm leading-relaxed">{s.value}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  )
}

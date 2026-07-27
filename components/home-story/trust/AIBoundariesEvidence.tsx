'use client'

import { motion, useReducedMotion } from 'framer-motion'

// Website Phase 8 — product evidence for "Does the AI act on its own, or
// handle medical questions?" A real safety response, not paraphrased
// marketing spin — near-verbatim from app/api/chat/route.ts's actual
// detectSafetyEscalation()-triggered 422 response (Phase 3A: shared
// lib/vyra/safety.ts's SAFETY_KEYWORDS list, a superset of the original
// Level-3 keyword list — injury, medication, pregnancy, and similar terms).
// The "no plan-editing" line is confirmed by lib/gemini.ts's streamModelText
// (Phase 3B) having no function-calling/tool architecture, and by Gym's
// capability table (lib/vyra/capabilities.ts) explicitly denying every plan-mutation
// capability.
export default function AIBoundariesEvidence() {
  const reduceMotion = useReducedMotion()

  const reveal = (delay: number) => reduceMotion
    ? { initial: { opacity: 0 }, whileInView: { opacity: 1 }, viewport: { once: true, margin: '-60px' }, transition: { duration: 0.3 } }
    : { initial: { opacity: 0, y: 10 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-60px' }, transition: { duration: 0.4, delay } }

  return (
    <div className="w-full rounded-2xl p-5" style={{ background: '#111', border: '1px solid #1a1a1a' }}>
      <div className="text-white/30 text-[11px] uppercase tracking-widest mb-4">AI Coach — safety response</div>

      <motion.div {...reveal(0)} className="flex justify-end mb-3">
        <div className="max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm" style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)', color: '#000', borderRadius: '16px 16px 4px 16px' }}>
          I tweaked my knee yesterday, what should I do?
        </div>
      </motion.div>

      <motion.div {...reveal(0.2)} className="flex justify-start mb-4">
        <div className="max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed" style={{ background: '#0a0a0a', border: '1px solid rgba(245,158,11,0.3)', color: 'rgba(255,255,255,0.8)', borderRadius: '16px 16px 16px 4px' }}>
          Your message contains health-related keywords (injury, medication, pregnancy, etc.). Please consult a
          qualified medical professional for these matters. I can only assist with general fitness and nutrition
          questions.
        </div>
      </motion.div>

      <motion.p {...reveal(0.35)} className="text-white/25 text-[11px] leading-relaxed">
        Blocked before the message reaches the AI model. The AI Coach also has no ability to edit workout or
        nutrition plans.
      </motion.p>
    </div>
  )
}

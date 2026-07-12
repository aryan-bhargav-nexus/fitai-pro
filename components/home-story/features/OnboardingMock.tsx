'use client'

import { motion, useReducedMotion } from 'framer-motion'

// Website Phase 7 — controlled recreation of the real 3-step onboarding
// flow (app/onboard/page.tsx): Step 1 profile/goals, Step 2 body-composition
// scan, Step 3 AI plan generation. The step 3 status line is drawn from the
// real STATUS_MESSAGES array in that file, not invented.
const STEPS = [
  { label: 'Goals & Profile', done: true },
  { label: 'Body Composition Scan', done: true },
  { label: 'Generating Plan', done: false },
]

export default function OnboardingMock() {
  const reduceMotion = useReducedMotion()

  const reveal = (delay: number) => reduceMotion
    ? { initial: { opacity: 0 }, whileInView: { opacity: 1 }, viewport: { once: true, margin: '-60px' }, transition: { duration: 0.3 } }
    : { initial: { opacity: 0, y: 10 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-60px' }, transition: { duration: 0.4, delay } }

  return (
    <div className="w-full h-full flex flex-col justify-center rounded-2xl p-5" style={{ background: '#111', border: '1px solid #1a1a1a' }}>
      <div className="space-y-3 mb-5">
        {STEPS.map((s, i) => (
          <motion.div key={s.label} {...reveal(i * 0.15)} className="flex items-center gap-3">
            <span
              className="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0"
              style={{
                background: s.done ? 'linear-gradient(135deg, #3B82F6, #22D3EE)' : 'transparent',
                border: s.done ? 'none' : '2px solid #3B82F6',
                color: s.done ? '#000' : '#3B82F6',
              }}
            >
              {s.done ? '✓' : i + 1}
            </span>
            <span className={`text-sm ${s.done ? 'text-white/50 line-through decoration-white/20' : 'text-white font-medium'}`}>{s.label}</span>
          </motion.div>
        ))}
      </div>

      <motion.div {...reveal(0.5)} className="rounded-xl p-3.5" style={{ background: '#0a0a0a', border: '1px solid #1a1a1a' }}>
        <div className="flex items-center gap-2">
          <span className="flex gap-1">
            {[0, 1, 2].map(i => (
              <motion.span
                key={i}
                className="w-1.5 h-1.5 rounded-full"
                style={{ background: '#3B82F6' }}
                animate={reduceMotion ? undefined : { opacity: [0.3, 1, 0.3] }}
                transition={reduceMotion ? undefined : { duration: 1.2, repeat: Infinity, delay: i * 0.2 }}
              />
            ))}
          </span>
          <span className="text-white/60 text-xs">Generating your workout plan...</span>
        </div>
      </motion.div>
    </div>
  )
}

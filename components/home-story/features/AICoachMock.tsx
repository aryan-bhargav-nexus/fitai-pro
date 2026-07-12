'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { memberStory } from '@/lib/home-story/memberStory'
import DemoMemberBadge from '../shared/DemoMemberBadge'

// Website Phase 7 — controlled recreation of the real AI Trainer chat
// (components/member/AIChat.tsx), the member-facing floating chat widget.
// Verified against the real implementation before writing this:
//   - Welcome message is near-verbatim from AIChat.tsx's initial state.
//   - The assistant's reply below references Arjun's ACTUAL story data
//     (plan.dailyCalories/proteinG, member.dietaryPreference) rather than
//     inventing new facts — mirroring the real system prompt's own
//     instruction to "reference their actual data when relevant."
//   - The closing disclosure line mirrors the real system prompt's own
//     safety framing (lib/gemini.ts: "never claim to be a certified,
//     licensed, or experienced trainer") — not new marketing spin.
//   - No plan-editing action is shown or implied — the real /api/chat route
//     has no function-calling/tool architecture that modifies plans.
const MESSAGES = [
  { role: 'assistant' as const, text: 'Hi! I\'m your personal AI trainer. I have full access to your workout plan, nutrition plan, and body composition data. Ask me anything!' },
  { role: 'user' as const, text: 'What should I eat before training today?' },
  { role: 'assistant' as const, text: null }, // computed from memberStory below
]

export default function AICoachMock() {
  const reduceMotion = useReducedMotion()
  const { plan, member } = memberStory
  const dietLabel = member.dietaryPreference === 'vegetarian' ? 'vegetarian' : member.dietaryPreference.replace('_', ' ')
  const groundedReply = `You're on a ${plan.dailyCalories} kcal plan with ${plan.proteinG}g protein. About an hour out, go for a ${dietLabel} carb + protein snack — something like ${plan.sampleMeals[0]?.description ?? 'paneer and oats'} would fit well.`

  const reveal = (delay: number) => reduceMotion
    ? { initial: { opacity: 0 }, whileInView: { opacity: 1 }, viewport: { once: true, margin: '-60px' }, transition: { duration: 0.3 } }
    : { initial: { opacity: 0, y: 10 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-60px' }, transition: { duration: 0.4, delay } }

  return (
    <div className="w-full h-full flex flex-col rounded-2xl overflow-hidden" style={{ background: '#0a0a0a', border: '1px solid #1a1a1a' }}>
      <div className="flex items-center gap-3 px-4 py-3.5 shrink-0" style={{ borderBottom: '1px solid #1a1a1a', background: '#111' }}>
        <div className="w-8 h-8 rounded-full flex items-center justify-center text-sm shrink-0" style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)' }}>🤖</div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-white font-semibold text-sm">AI Trainer</span>
            <DemoMemberBadge />
          </div>
          <div className="text-white/30 text-xs flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400 inline-block" />
            Online 24/7 · {member.name}
          </div>
        </div>
      </div>

      <div className="flex-1 p-4 space-y-3 overflow-hidden">
        {MESSAGES.map((m, i) => (
          <motion.div key={i} {...reveal(i * 0.3)} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className="max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed"
              style={{
                background: m.role === 'user' ? 'linear-gradient(135deg, #3B82F6, #22D3EE)' : '#111',
                color: m.role === 'user' ? '#000' : 'rgba(255,255,255,0.85)',
                border: m.role === 'assistant' ? '1px solid #1a1a1a' : 'none',
                borderRadius: m.role === 'user' ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
              }}
            >
              {m.text ?? groundedReply}
            </div>
          </motion.div>
        ))}
      </div>

      <p className="text-white/20 text-[10px] leading-relaxed px-4 pb-3.5">
        Vytal is an AI assistant, not a certified trainer or medical professional.
      </p>
    </div>
  )
}

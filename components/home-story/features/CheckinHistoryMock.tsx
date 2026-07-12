'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { memberStory } from '@/lib/home-story/memberStory'
import { scoreColor } from '@/lib/design/tokens'
import DemoMemberBadge from '../shared/DemoMemberBadge'

// Website Phase 7 — a different strategic angle on data the visitor has
// already seen (Part 10): Phase 3's WeeklyCheckInMock showed the member's
// OWN check-in experience in full 5-dimension detail. This tile instead
// shows the STAFF-facing view (components/gym/MemberCheckinHistory.tsx) —
// a compact, glanceable history list, not the member's detailed form. Same
// underlying real data (memberStory.checkins), a genuinely different
// product surface and audience.
export default function CheckinHistoryMock() {
  const reduceMotion = useReducedMotion()
  const { checkins, member } = memberStory

  const reveal = (delay: number) => reduceMotion
    ? { initial: { opacity: 0 }, whileInView: { opacity: 1 }, viewport: { once: true, margin: '-60px' }, transition: { duration: 0.3 } }
    : { initial: { opacity: 0, x: -10 }, whileInView: { opacity: 1, x: 0 }, viewport: { once: true, margin: '-60px' }, transition: { duration: 0.4, delay } }

  return (
    <div className="w-full h-full flex flex-col rounded-2xl p-5" style={{ background: '#111', border: '1px solid #1a1a1a' }}>
      <div className="flex items-center justify-between mb-4">
        <span className="text-white/60 text-sm font-medium">{member.name}&rsquo;s check-in history</span>
        <DemoMemberBadge />
      </div>

      <div className="space-y-2 flex-1">
        {checkins.slice().reverse().map((c, i) => (
          <motion.div key={c.weekLabel} {...reveal(i * 0.1)} className="flex items-center justify-between rounded-lg px-3 py-2.5" style={{ background: '#0a0a0a', border: '1px solid #1a1a1a' }}>
            <span className="text-white/50 text-xs">{c.weekLabel}</span>
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full" style={{ background: scoreColor(c.recoveryScore) }} />
              <span className="text-white/70 text-xs font-mono">Recovery {c.recoveryScore}</span>
            </span>
          </motion.div>
        ))}
      </div>

      <p className="text-white/25 text-[11px] leading-relaxed mt-4">Your team can review any member&rsquo;s full check-in history — not just the weeks Vytal flags.</p>
    </div>
  )
}

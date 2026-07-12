'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { memberStory } from '@/lib/home-story/memberStory'
import DemoMemberBadge from '../shared/DemoMemberBadge'

// The Phase 3 climax — deliberately stops short of the full Trainer
// Intelligence resolution (no priority badge, no evidence sentence, no
// recommended action — those are Phase 4). Shows only that Vytal is
// tracking a trend across check-ins, using recovery scores directly from
// the shared story data. A simple CSS bar chart, no charting dependency.
function barColor(score: number): string {
  if (score <= 25) return '#f87171'
  if (score <= 50) return '#f59e0b'
  return '#4ade80'
}

export default function EmergingPatternMock() {
  const reduceMotion = useReducedMotion()
  const { checkins } = memberStory
  const maxScore = 100

  return (
    <div className="w-full max-w-md mx-auto rounded-2xl p-6" style={{ background: '#111', border: '1px solid #1a1a1a', boxShadow: '0 20px 60px rgba(0,0,0,0.4)' }}>
      <div className="flex items-center justify-between mb-1">
        <span className="text-white/30 text-[11px] uppercase tracking-widest">Recovery Trend</span>
        <DemoMemberBadge />
      </div>
      <div className="flex items-center gap-2 mt-1 mb-6">
        <span className="w-1.5 h-1.5 rounded-full" style={{ background: '#22D3EE' }} />
        <span className="text-[11px] font-semibold" style={{ color: '#22D3EE' }}>Vytal is tracking a pattern here</span>
      </div>

      <div className="flex items-end justify-between gap-4 h-32 mb-3">
        {checkins.map((c, i) => (
          <div key={c.weekLabel} className="flex-1 flex flex-col items-center justify-end h-full">
            <motion.div
              initial={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
              whileInView={{ height: `${(c.recoveryScore / maxScore) * 100}%`, opacity: 1 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: reduceMotion ? 0.3 : 0.6, delay: i * 0.15 }}
              className="w-full rounded-t-md"
              style={{ background: barColor(c.recoveryScore), minHeight: 4 }}
            />
            <div className="font-mono text-white/50 text-[10px] mt-2">{c.recoveryScore}</div>
            <div className="text-white/30 text-[10px] mt-0.5">{c.weekLabel}</div>
          </div>
        ))}
      </div>

      <p className="text-white/40 text-xs leading-relaxed text-center pt-3" style={{ borderTop: '1px solid #1a1a1a' }}>
        One low-recovery check-in means little on its own. A repeated pattern across weeks is
        different — that&rsquo;s what Vytal is built to notice.
      </p>
    </div>
  )
}

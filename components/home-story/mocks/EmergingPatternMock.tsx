'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { memberStory } from '@/lib/home-story/memberStory'
import DemoMemberBadge from '../shared/DemoMemberBadge'

// The Phase 3 climax — deliberately stops short of the full Trainer
// Intelligence resolution (no priority badge, no evidence sentence, no
// recommended action — those are Phase 4). Shows only that Vytal is
// tracking a trend across check-ins, using recovery scores directly from
// the shared story data. A simple CSS bar chart, no charting dependency.
//
// Website Phase 3.5 (Part 16 — "the strongest mobile motion moment"): after
// the 3 bars grow in, a connecting line draws itself across their tops,
// visually turning 3 isolated bars into one continuous trend line — the
// "isolated records -> connected pattern" payoff the whole sequence has
// been building toward. Still deliberately stops before naming a signal,
// priority, or recommended action.
function barColor(score: number): string {
  if (score <= 25) return '#f87171'
  if (score <= 50) return '#f59e0b'
  return '#4ade80'
}

const BAR_REVEAL_DURATION = 0.6
const BAR_STAGGER = 0.15
const LINE_DELAY = BAR_STAGGER * 2 + BAR_REVEAL_DURATION + 0.15

export default function EmergingPatternMock() {
  const reduceMotion = useReducedMotion()
  const { checkins } = memberStory
  const maxScore = 100

  // Point x/y as percentages of the chart box, matching 3 equal flex
  // columns (centers at 1/6, 1/2, 5/6) and bar height = score% from the
  // bottom, so the top of each bar sits at y = 100 - score.
  const points = checkins.map((c, i) => ({
    x: (i + 0.5) * (100 / checkins.length),
    y: 100 - (c.recoveryScore / maxScore) * 100,
  }))
  const polylinePoints = points.map(p => `${p.x},${p.y}`).join(' ')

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

      <div className="relative flex items-end justify-between gap-4 h-32 mb-3">
        {!reduceMotion && (
          <svg
            aria-hidden="true"
            className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
          >
            <motion.polyline
              points={polylinePoints}
              fill="none"
              stroke="#22D3EE"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              initial={{ pathLength: 0, opacity: 0 }}
              whileInView={{ pathLength: 1, opacity: 0.8 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.7, delay: LINE_DELAY, ease: 'easeInOut' }}
            />
          </svg>
        )}

        {checkins.map((c, i) => (
          <div key={c.weekLabel} className="flex-1 flex flex-col items-center justify-end h-full">
            <motion.div
              initial={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
              whileInView={{ height: `${(c.recoveryScore / maxScore) * 100}%`, opacity: 1 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: reduceMotion ? 0.3 : BAR_REVEAL_DURATION, delay: i * BAR_STAGGER }}
              className="w-full rounded-t-md"
              style={{ background: barColor(c.recoveryScore), minHeight: 4 }}
            />
            <div className="font-mono text-white/50 text-[10px] mt-2">{c.recoveryScore}</div>
            <div className="text-white/30 text-[10px] mt-0.5">{c.weekLabel}</div>
          </div>
        ))}
      </div>

      <motion.p
        className="text-white/40 text-xs leading-relaxed text-center pt-3"
        style={{ borderTop: '1px solid #1a1a1a' }}
        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-60px' }}
        transition={{ duration: 0.5, delay: reduceMotion ? 0 : LINE_DELAY + 0.4 }}
      >
        One low-recovery check-in means little on its own. A repeated pattern across weeks is
        different — that&rsquo;s what Vytal is built to notice.
      </motion.p>
    </div>
  )
}

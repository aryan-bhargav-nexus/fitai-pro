'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { memberStory } from '@/lib/home-story/memberStory'
import DemoMemberBadge from '../shared/DemoMemberBadge'
import { StaggerGroup, StaggerItem } from '../shared/StaggerReveal'

// Controlled recreation of the real weekly check-in history — the 5 real
// normalized dimensions (lib/checkins/questions.ts), shown week over week.
// Recovery is visually emphasized (color-coded by score) because it's the
// dimension this story's pattern is about — every other dimension stays a
// neutral, healthy color throughout, matching the underlying data exactly.
//
// Website Phase 3.5: this is the component most responsible for conveying
// "time is passing" (Part 15) — weeks now cascade in one at a time on a
// longer stagger than the other mocks, and a connecting line grows down the
// left edge between them as each week lands, visualizing weeks accumulating
// into a continuous record rather than 3 unrelated cards.
function scoreColor(score: number): string {
  if (score <= 25) return '#f87171'
  if (score <= 50) return '#f59e0b'
  return '#4ade80'
}

const DIMENSIONS: { key: 'energyScore' | 'recoveryScore' | 'sorenessScore' | 'workoutDifficultyScore' | 'nutritionAdherenceScore'; label: string }[] = [
  { key: 'energyScore', label: 'Energy' },
  { key: 'recoveryScore', label: 'Recovery' },
  { key: 'sorenessScore', label: 'Soreness' },
  { key: 'workoutDifficultyScore', label: 'Workout Fit' },
  { key: 'nutritionAdherenceScore', label: 'Nutrition' },
]

export default function WeeklyCheckInMock() {
  const reduceMotion = useReducedMotion()
  const { checkins } = memberStory

  return (
    <div className="w-full max-w-md mx-auto rounded-2xl p-6" style={{ background: '#111', border: '1px solid #1a1a1a', boxShadow: '0 20px 60px rgba(0,0,0,0.4)' }}>
      <div className="flex items-center justify-between mb-5">
        <span className="text-white/30 text-[11px] uppercase tracking-widest">Weekly Check-ins</span>
        <DemoMemberBadge />
      </div>

      <div className="relative">
        {!reduceMotion && (
          <motion.div
            aria-hidden="true"
            className="absolute left-[7px] top-3 bottom-3 w-px origin-top"
            style={{ background: 'linear-gradient(180deg, rgba(59,130,246,0.5), rgba(59,130,246,0.1))' }}
            initial={{ scaleY: 0 }}
            whileInView={{ scaleY: 1 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.9, delay: 0.3, ease: 'easeInOut' }}
          />
        )}

        <StaggerGroup className="space-y-3" staggerChildren={0.28}>
          {checkins.map(c => (
            <StaggerItem key={c.weekLabel} className="relative pl-5">
              <span
                aria-hidden="true"
                className="absolute left-0 top-4 w-[15px] h-[15px] rounded-full"
                style={{ background: '#0a0a0a', border: '2px solid #3B82F6' }}
              />
              <div className="rounded-xl p-3.5" style={{ background: '#0a0a0a', border: '1px solid #1a1a1a' }}>
                <div className="text-white/50 text-xs font-semibold mb-2.5">{c.weekLabel}</div>
                <div className="grid grid-cols-5 gap-1.5">
                  {DIMENSIONS.map(d => (
                    <div key={d.key} className="text-center">
                      <div className="font-mono font-bold text-sm" style={{ color: d.key === 'recoveryScore' ? scoreColor(c[d.key]) : 'rgba(255,255,255,0.75)' }}>
                        {c[d.key]}
                      </div>
                      <div className="text-white/25 text-[9px] leading-tight mt-0.5">{d.label}</div>
                    </div>
                  ))}
                </div>
              </div>
            </StaggerItem>
          ))}
        </StaggerGroup>
      </div>
    </div>
  )
}

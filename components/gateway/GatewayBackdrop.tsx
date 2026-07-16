'use client'

import { motion, useReducedMotion } from 'framer-motion'

// Ambient, heavily blurred glimpses of the real product surfaces — trainer
// dashboard, member dashboard, recovery cards, workout plans, nutrition,
// InBody, progress graphs, signals. Built from abstract bar/row/ring/dot
// shapes with no real text or data (so nothing is ever "readable," blur or
// not) — purely to create curiosity in the background while the foreground
// (headline + choice cards) stays the only legible thing on the page.
const GLIMPSES: { top: string; left: string; size: number; color: string; kind: 'rows' | 'bars' | 'rings' | 'grid' | 'pulse'; duration: number; delay: number }[] = [
  { top: '6%', left: '4%', size: 260, color: '#3B82F6', kind: 'rows', duration: 9, delay: 0 },
  { top: '55%', left: '2%', size: 230, color: '#3B82F6', kind: 'bars', duration: 11, delay: 0.6 },
  { top: '10%', left: '76%', size: 240, color: '#10B981', kind: 'bars', duration: 10, delay: 0.3 },
  { top: '64%', left: '74%', size: 220, color: '#10B981', kind: 'rings', duration: 12, delay: 0.9 },
  { top: '34%', left: '86%', size: 190, color: '#3B82F6', kind: 'grid', duration: 8, delay: 1.2 },
  { top: '78%', left: '40%', size: 200, color: '#10B981', kind: 'rows', duration: 13, delay: 0.4 },
  { top: '2%', left: '42%', size: 180, color: '#3B82F6', kind: 'grid', duration: 10, delay: 0.8 },
  { top: '42%', left: '18%', size: 170, color: '#10B981', kind: 'pulse', duration: 9.5, delay: 1.5 },
]

function GlimpseShape({ kind, color }: { kind: (typeof GLIMPSES)[number]['kind']; color: string }) {
  if (kind === 'pulse') {
    return (
      <div className="grid grid-cols-4 gap-3 p-6 w-full h-full items-center">
        {[0.9, 0.4, 0.7, 0.55, 0.3, 0.85, 0.5, 0.65].map((s, i) => (
          <div key={i} className="rounded-full aspect-square" style={{ background: color, opacity: s }} />
        ))}
      </div>
    )
  }
  if (kind === 'rows') {
    return (
      <div className="flex flex-col gap-3 p-6 w-full h-full justify-center">
        {[0.9, 0.6, 0.75, 0.45].map((w, i) => (
          <div key={i} className="h-3 rounded-full" style={{ width: `${w * 100}%`, background: color }} />
        ))}
      </div>
    )
  }
  if (kind === 'bars') {
    return (
      <div className="flex items-end gap-2.5 p-6 w-full h-full">
        {[0.4, 0.7, 0.55, 0.9, 0.35, 0.65].map((h, i) => (
          <div key={i} className="flex-1 rounded-t-md" style={{ height: `${h * 100}%`, background: color }} />
        ))}
      </div>
    )
  }
  if (kind === 'rings') {
    return (
      <div className="flex items-center justify-center gap-4 p-6 w-full h-full">
        {[1, 0.75, 0.55].map((s, i) => (
          <div key={i} className="rounded-full" style={{ width: 60 * s, height: 60 * s, border: `10px solid ${color}` }} />
        ))}
      </div>
    )
  }
  return (
    <div className="grid grid-cols-3 gap-2.5 p-6 w-full h-full">
      {Array.from({ length: 9 }).map((_, i) => (
        <div key={i} className="rounded-lg" style={{ background: color, opacity: (i % 4 === 0) ? 1 : 0.5 }} />
      ))}
    </div>
  )
}

export default function GatewayBackdrop() {
  const reduceMotion = useReducedMotion()

  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden pointer-events-none select-none">
      <div className="absolute inset-0" style={{ filter: 'blur(56px)', opacity: 0.16 }}>
        {GLIMPSES.map((g, i) => (
          <motion.div
            key={i}
            className="absolute rounded-3xl"
            style={{ top: g.top, left: g.left, width: g.size, height: g.size * 0.72, background: 'rgba(255,255,255,0.02)' }}
            animate={reduceMotion ? undefined : { y: [0, -18, 0] }}
            transition={{ duration: g.duration, delay: g.delay, repeat: Infinity, ease: 'easeInOut' }}
          >
            <GlimpseShape kind={g.kind} color={g.color} />
          </motion.div>
        ))}
      </div>

      {/* Darkening vignette so the blurred glimpses never compete with the foreground */}
      <div
        className="absolute inset-0"
        style={{ background: 'radial-gradient(ellipse 70% 60% at 50% 45%, transparent 0%, rgba(5,6,8,0.55) 55%, #050608 100%)' }}
      />
    </div>
  )
}

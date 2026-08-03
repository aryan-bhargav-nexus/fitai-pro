'use client'

import { motion, useReducedMotion } from 'framer-motion'

// Ambient, near-imperceptible glimpses of a "fitness intelligence"
// atmosphere — body composition trends, recovery graphs, progress curves,
// nutrition rings, readiness/AI-insight signals, weekly check-in grids,
// muscle/volume bars. No stock photography, no people, no equipment, no
// real text or numbers anywhere (so nothing is ever "readable," blur or
// not) — every shape is drawn from plain divs/SVG so the page still
// subconsciously reads as "this is about fitness" without anything being
// inspectable. Two depth bands (far/near) get independently tuned
// blur + opacity rather than one flat blur, for actual layered depth.
const FAR: { top: string; left: string; size: number; color: string; kind: Kind; duration: number; delay: number }[] = [
  { top: '4%', left: '2%', size: 300, color: 'rgb(var(--color-accent))', kind: 'trend', duration: 14, delay: 0 },
  { top: '58%', left: '0%', size: 260, color: 'rgb(var(--color-success))', kind: 'rows', duration: 16, delay: 0.8 },
  { top: '30%', left: '90%', size: 240, color: 'rgb(var(--color-accent))', kind: 'grid', duration: 15, delay: 1.4 },
  { top: '80%', left: '46%', size: 220, color: 'rgb(var(--color-success))', kind: 'bars', duration: 13, delay: 0.5 },
]

const NEAR: { top: string; left: string; size: number; color: string; kind: Kind; duration: number; delay: number }[] = [
  { top: '12%', left: '78%', size: 210, color: 'rgb(var(--color-success))', kind: 'rings', duration: 10, delay: 0.3 },
  { top: '64%', left: '76%', size: 190, color: 'rgb(var(--color-accent))', kind: 'trend', duration: 11, delay: 0.9 },
  { top: '38%', left: '16%', size: 170, color: 'rgb(var(--color-success))', kind: 'pulse', duration: 9.5, delay: 1.5 },
  { top: '2%', left: '40%', size: 180, color: 'rgb(var(--color-accent))', kind: 'bars', duration: 10.5, delay: 0.6 },
]

type Kind = 'rows' | 'bars' | 'rings' | 'grid' | 'pulse' | 'trend'

function GlimpseShape({ kind, color }: { kind: Kind; color: string }) {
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
  if (kind === 'grid') {
    return (
      <div className="grid grid-cols-3 gap-2.5 p-6 w-full h-full">
        {Array.from({ length: 9 }).map((_, i) => (
          <div key={i} className="rounded-lg" style={{ background: color, opacity: (i % 4 === 0) ? 1 : 0.5 }} />
        ))}
      </div>
    )
  }
  if (kind === 'pulse') {
    return (
      <div className="grid grid-cols-4 gap-3 p-6 w-full h-full items-center">
        {[0.9, 0.4, 0.7, 0.55, 0.3, 0.85, 0.5, 0.65].map((s, i) => (
          <div key={i} className="rounded-full aspect-square" style={{ background: color, opacity: s }} />
        ))}
      </div>
    )
  }
  // 'trend' — a soft rising curve, standing in for progress/recovery graphs
  return (
    <svg viewBox="0 0 200 100" className="w-full h-full p-6" fill="none">
      <path
        d="M4 82 C 40 70, 55 50, 80 55 S 120 30, 145 34 S 175 12, 196 8"
        stroke={color}
        strokeWidth="6"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  )
}

function GlimpseLayer({
  items, blur, opacity, floatRange,
}: {
  items: typeof FAR
  blur: number
  opacity: number
  floatRange: number
}) {
  const reduceMotion = useReducedMotion()
  return (
    <>
      {items.map((g, i) => (
        <motion.div
          key={i}
          className="absolute rounded-3xl"
          style={{
            top: g.top, left: g.left, width: g.size, height: g.size * 0.72,
            background: 'rgb(var(--color-fg) / 0.02)', filter: `blur(${blur}px)`, opacity,
          }}
          animate={reduceMotion ? undefined : { y: [0, -floatRange, 0] }}
          transition={{ duration: g.duration, delay: g.delay, repeat: Infinity, ease: 'easeInOut' }}
        >
          <GlimpseShape kind={g.kind} color={g.color} />
        </motion.div>
      ))}
    </>
  )
}

export default function GatewayBackdrop() {
  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden pointer-events-none select-none">
      {/* Far layer — heaviest blur, lowest opacity, largest shapes: reads as pure atmosphere */}
      <GlimpseLayer items={FAR} blur={82} opacity={0.07} floatRange={14} />
      {/* Near layer — slightly less blur/more opacity so depth is perceptible, still fully unreadable */}
      <GlimpseLayer items={NEAR} blur={54} opacity={0.13} floatRange={18} />

      {/* Darkening vignette so the blurred glimpses never compete with the foreground */}
      <div
        className="absolute inset-0"
        style={{ background: 'radial-gradient(ellipse 70% 60% at 50% 45%, transparent 0%, rgba(5,6,8,0.55) 55%, #050608 100%)' }}
      />
    </div>
  )
}

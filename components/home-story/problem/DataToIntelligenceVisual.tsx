'use client'

import { motion, useReducedMotion } from 'framer-motion'

// Lightweight, single-pass scroll reveal (Part 21: "keep implementation
// lightweight... this is a conceptual problem/solution preview only" — the
// full Intelligence Engine transition belongs to a later phase). Every data
// type listed is real and deployed (Part 22) — no billing/CRM/WhatsApp/
// automatic-intervention/Memory-retrieval claims.

const DATA_POINTS = ['Attendance', 'Body Composition', 'Workout Plan', 'Weekly Check-in', 'Member Feedback']

const OUTPUT_ROWS = [
  { label: 'Priority', value: 'High' },
  { label: 'Why', value: 'Recurring pattern detected' },
  { label: 'Recommended', value: 'Speak with the member' },
]

export default function DataToIntelligenceVisual() {
  const reduceMotion = useReducedMotion()
  const stagger = (i: number, base = 0) => reduceMotion
    ? { initial: { opacity: 0 }, whileInView: { opacity: 1 }, viewport: { once: true, margin: '-80px' }, transition: { duration: 0.3, delay: base } }
    : { initial: { opacity: 0, x: -16 }, whileInView: { opacity: 1, x: 0 }, viewport: { once: true, margin: '-80px' }, transition: { duration: 0.5, delay: base + i * 0.08 } }

  return (
    <div className="grid md:grid-cols-[1fr_auto_1fr] gap-8 md:gap-6 items-center">
      {/* BEFORE — fragmented data */}
      <div>
        <div className="text-white/30 text-xs uppercase tracking-widest mb-4 text-center md:text-left">Fragmented member data</div>
        <div className="flex flex-col gap-2.5">
          {DATA_POINTS.map((d, i) => (
            <motion.div
              key={d}
              {...stagger(i)}
              className="rounded-xl px-4 py-3 text-sm text-white/50 bg-surface border border-border"
            >
              {d}
            </motion.div>
          ))}
        </div>
      </div>

      {/* CONNECTOR */}
      <motion.div
        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.8 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: 0.5, delay: 0.5 }}
        className="flex flex-col items-center justify-center gap-2 py-4 md:py-0"
      >
        <div className="hidden md:block w-16 h-px" style={{ background: 'linear-gradient(90deg, rgb(var(--color-border)), rgb(var(--color-accent)))' }} />
        <div className="md:hidden w-px h-10" style={{ background: 'linear-gradient(180deg, rgb(var(--color-border)), rgb(var(--color-accent)))' }} />
        <span className="text-[11px] text-center text-white/40 max-w-[9rem] leading-snug">Vytal connects the signals</span>
        <div className="hidden md:block w-16 h-px" style={{ background: 'linear-gradient(90deg, rgb(var(--color-accent)), rgb(var(--color-border)))' }} />
        <div className="md:hidden w-px h-10" style={{ background: 'linear-gradient(180deg, rgb(var(--color-accent)), rgb(var(--color-border)))' }} />
      </motion.div>

      {/* AFTER — actionable intelligence */}
      <motion.div
        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, x: 16 }}
        whileInView={{ opacity: 1, x: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: 0.6, delay: 0.7 }}
      >
        <div className="text-white/30 text-xs uppercase tracking-widest mb-4 text-center md:text-left">Actionable member intelligence</div>
        <div className="rounded-2xl p-5 bg-card border border-accent/25">
          {OUTPUT_ROWS.map(r => (
            <div key={r.label} className={`flex items-center justify-between py-2 ${r.label === 'Priority' ? '' : 'border-t border-border'}`}>
              <span className="text-white/40 text-xs uppercase tracking-wider">{r.label}</span>
              <span className="text-white/85 text-sm font-medium text-right">{r.value}</span>
            </div>
          ))}
        </div>
      </motion.div>
    </div>
  )
}

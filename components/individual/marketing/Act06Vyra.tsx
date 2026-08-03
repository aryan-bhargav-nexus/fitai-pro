'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { INDIVIDUAL_COLORS, glassCard } from '../palette'
import { VYRA_NAME } from '@/lib/individual/vyra'

const CAPABILITIES = [
  {
    title: 'Understands your actual plan',
    desc: `Ask ${VYRA_NAME} why today looks the way it does, and it answers from your real training and nutrition data — not a generic script.`,
  },
  {
    title: 'Proposes changes, never forces them',
    desc: `Every plan change ${VYRA_NAME} suggests — swap an exercise, replace a meal, add a recurring rule — is shown to you first: what changes, why, and what stays the same. Nothing is written until you say yes.`,
  },
  {
    title: 'Checks in, and notices patterns',
    desc: `${VYRA_NAME} asks short, adaptive check-ins over time and watches for real patterns — like consistently poor recovery — then proposes an adjustment, with your confirmation always required.`,
  },
  {
    title: 'Remembers what you tell it',
    desc: `Preferences and recurring rules you set are saved as durable memory and respected in every future plan — you don't repeat yourself.`,
  },
]

const NOT_LIST = [
  'Not a medical service — never diagnoses, treats, or replaces a doctor or dietitian.',
  'Not autonomous — it never edits your plan without your explicit confirmation.',
  'Not connected to wearables or sleep trackers today.',
  'Not a voice assistant, and it doesn’t analyse your exercise form on camera.',
]

// Act 6 — VYRA, the major section. Introduced as a brand concept — a
// fitness companion / presence that stays with you through the journey —
// never as an AI feature. Deliberately no implementation language ("model",
// "machine learning", "powered by [provider]") and no floating-chatbot
// visual: the orb below is a calm, abstract presence (visually consistent
// with components/individual-app/VyraOrb.tsx), with room reserved for
// future animation rather than an interactive widget metaphor. Capability
// claims below still map to the real product (vyraContext.ts, vyraIntent.ts,
// vyraMutations.ts, vyraMemory.ts, checkinEligibility.ts /
// checkinPatterns.ts) but are written in outcome language, not technical
// language. The "not" list exists because Phase 5 explicitly forbids
// implying capabilities VYRA does not have.
export default function Act06Vyra() {
  const reduceMotion = useReducedMotion()

  return (
    <section id="vyra" className="relative w-full py-28 sm:py-36 px-4 sm:px-6 overflow-hidden scroll-mt-20">
      <div className="max-w-5xl mx-auto">
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.5 }}
          className="text-center mb-16"
        >
          {/* Calm, abstract presence — space reserved for a future gentle
              animation. No chat-bubble or widget imagery on purpose. */}
          <div
            aria-hidden="true"
            className="w-16 h-16 rounded-full mx-auto mb-6"
            style={{ background: INDIVIDUAL_COLORS.gradient, boxShadow: '0 0 32px rgba(59,130,246,0.25)' }}
          />
          <h2 className="font-syne font-black text-4xl sm:text-5xl text-white mb-4">{VYRA_NAME}</h2>
          <p className="text-sm font-semibold mb-5" style={{ color: INDIVIDUAL_COLORS.blue }}>Your fitness companion, with you throughout</p>
          <p className="text-white/50 text-base leading-relaxed max-w-lg mx-auto">
            VYRA is always with you inside Vytal Individual — grounded in your own data, transparent about
            every recommendation, and never in control of your plan without your say-so.
          </p>
        </motion.div>

        <div className="grid sm:grid-cols-2 gap-5 mb-10">
          {CAPABILITIES.map((c, i) => (
            <motion.div
              key={c.title}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.5, delay: reduceMotion ? 0 : i * 0.08 }}
              className="rounded-3xl p-7"
              style={glassCard}
            >
              <h3 className="font-syne font-bold text-lg text-white mb-2">{c.title}</h3>
              <p className="text-white/50 text-sm leading-relaxed">{c.desc}</p>
            </motion.div>
          ))}
        </div>

        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.5 }}
          className="max-w-2xl mx-auto rounded-2xl p-6"
          style={{ background: 'rgb(var(--color-fg) / 0.02)', border: '1px solid rgb(var(--color-fg) / 0.06)' }}
        >
          <div className="text-white/35 text-[11px] uppercase tracking-widest mb-3">To be clear about what {VYRA_NAME} is not</div>
          <ul className="space-y-2">
            {NOT_LIST.map(item => (
              <li key={item} className="flex items-start gap-2.5 text-white/40 text-xs leading-relaxed">
                <span className="w-1 h-1 rounded-full mt-1.5 shrink-0 bg-white/25" />
                {item}
              </li>
            ))}
          </ul>
        </motion.div>
      </div>
    </section>
  )
}

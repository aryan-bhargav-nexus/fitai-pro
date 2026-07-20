'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { INDIVIDUAL_COLORS, glassCard } from '../palette'
import { VYRA_NAME, VYRA_POSITIONING } from '@/lib/individual/vyra'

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

// Act 6 — VYRA, the major section. Every capability claim maps directly to
// Phase 4 / Phase 4 Finalization: vyraContext.ts (context assembly),
// vyraIntent.ts (understanding), vyraMutations.ts (controlled, confirmed
// plan edits — replace_exercise, replace_meal_item, replace_meal,
// add_recurring_dietary_constraint), vyraMemory.ts (durable memory),
// checkinEligibility.ts / checkinPatterns.ts (adaptive check-ins and
// pattern-triggered adaptation proposals). The "not" list exists because
// Phase 5 explicitly forbids implying capabilities VYRA does not have.
export default function Act06Vyra() {
  const reduceMotion = useReducedMotion()

  return (
    <section id="vyra" className="relative w-full py-28 px-4 sm:px-6 overflow-hidden scroll-mt-20">
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10"
        style={{ background: 'radial-gradient(ellipse 80% 60% at 50% 30%, rgba(59,130,246,0.14) 0%, transparent 65%)' }}
      />

      <div className="max-w-5xl mx-auto">
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.5 }}
          className="text-center mb-16"
        >
          <motion.div
            animate={reduceMotion ? undefined : { boxShadow: ['0 0 0px rgba(59,130,246,0.0)', '0 0 40px rgba(59,130,246,0.35)', '0 0 0px rgba(59,130,246,0.0)'] }}
            transition={{ duration: 3.5, repeat: Infinity, ease: 'easeInOut' }}
            className="w-16 h-16 rounded-full mx-auto mb-6"
            style={{ background: INDIVIDUAL_COLORS.gradient }}
          />
          <h2 className="font-syne font-black text-4xl sm:text-5xl text-white mb-4">{VYRA_NAME}</h2>
          <p className="text-sm font-semibold mb-5" style={{ color: INDIVIDUAL_COLORS.blue }}>{VYRA_POSITIONING}</p>
          <p className="text-white/50 text-base leading-relaxed max-w-lg mx-auto">
            Your AI companion inside Vytal Individual — grounded in your own data, transparent about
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
          style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}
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

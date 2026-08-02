'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { TRAINER_COLORS, glassCard } from './palette'

const CLIENT_GETS = [
  { label: 'Their own login', has: true },
  { label: 'Personalized training plan', has: true },
  { label: 'Personalized nutrition guidance', has: true },
  { label: 'Progress view (body composition over time)', has: true },
  { label: 'Body composition (BCA) upload & view', has: true },
  { label: 'VYRA with full plan-editing (Vytal Individual only — clients get read-only VYRA guidance)', has: false },
]

const TRAINER_ONLY = ['Adding and managing clients', 'The Trainer Intelligence feed across your whole roster', 'Reviewing and adjusting what Vytal generates before it reaches a client']

// Phase 6.5 Section 7 — Client Experience. Commercially important, so this
// stays strictly accurate to what the Gym member portal (app/member-
// dashboard/**) actually renders for a trainer-audience client profile:
// training, nutrition, progress and BCA — the same experience a Gym member
// gets, because the underlying gym_id-based architecture is shared. Phase
// 4B unified the visible AI branding across both products (Gym's chat
// surface now also presents itself as VYRA — components/member/AIChat.tsx),
// but the CAPABILITY split from Phase 3A is untouched and remains the real
// differentiator: a trainer/gym client's VYRA is read/advise-only
// (lib/vyra/capabilities.ts's GYM_CAPABILITIES), never full plan-editing
// mutation the way Vytal Individual's VYRA is. This row must keep
// reflecting that capability gap, not a naming gap that no longer exists.
export default function TrainerClientExperience() {
  const reduceMotion = useReducedMotion()

  return (
    <section className="w-full py-24 sm:py-28 lg:py-32 px-4 sm:px-6">
      <div className="max-w-4xl mx-auto">
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.5 }}
          className="text-center mb-14"
        >
          <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: TRAINER_COLORS.accent }}>
            What your client actually gets
          </div>
          <h2 className="font-syne font-black text-3xl sm:text-4xl text-white max-w-xl mx-auto">
            You coach. Your client sees their own plan.
          </h2>
        </motion.div>

        <div className="grid sm:grid-cols-2 gap-8 items-start">
          <motion.div
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.5 }}
            className="rounded-3xl p-7"
            style={glassCard}
          >
            <h3 className="font-syne font-bold text-white text-base mb-4">Your client&rsquo;s own portal</h3>
            <ul className="space-y-3">
              {CLIENT_GETS.map(item => (
                <li key={item.label} className="flex items-start gap-2.5 text-sm leading-relaxed" style={{ color: item.has ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.35)' }}>
                  <span className="w-4 shrink-0 mt-0.5">{item.has ? '✓' : '—'}</span>
                  {item.label}
                </li>
              ))}
            </ul>
          </motion.div>

          <motion.div
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="rounded-3xl p-7"
            style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}
          >
            <h3 className="font-syne font-bold text-white text-base mb-4">Only you can do this</h3>
            <ul className="space-y-3">
              {TRAINER_ONLY.map(item => (
                <li key={item} className="flex items-start gap-2.5 text-white/60 text-sm leading-relaxed">
                  <span className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0" style={{ background: TRAINER_COLORS.accent }} />
                  {item}
                </li>
              ))}
            </ul>
          </motion.div>
        </div>

        <p className="text-white/25 text-xs text-center max-w-lg mx-auto mt-8 leading-relaxed">
          VYRA is part of Vytal Individual, a separate product for people managing their own fitness
          journey — it isn&rsquo;t part of the Trainer product today.
        </p>
      </div>
    </section>
  )
}

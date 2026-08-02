'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { TRAINER_COLORS, glassCard } from './palette'

const FAQS = [
  { q: 'What is Vytal for Personal Trainers?', a: 'An intelligence layer for independent trainers — it helps you organize client context, generate personalized training and nutrition starting points, and see progress and body composition across your roster.' },
  { q: 'Does Vytal replace me as a trainer?', a: 'No. You remain the coach, the decision-maker and the person responsible for your coaching relationship. Vytal supports that work — it doesn’t take it over.' },
  { q: 'Is this the same as Vytal Individual?', a: 'No. Vytal Individual is for one person managing their own fitness journey, including VYRA, their AI companion. Vytal for Personal Trainers is a separate product for a professional managing a client roster — it is not simply multiple Vytal Individual subscriptions bundled together.' },
  { q: 'Do my clients get their own portal?', a: 'Yes. Each client gets their own login where they can see their training plan, nutrition guidance, progress and body composition (BCA) data.' },
  { q: 'Can I create personalized workout plans?', a: 'Yes — Vytal generates a personalized training plan for each client based on their goals, experience and available equipment, which you review before it reaches them.' },
  { q: 'Can I create personalized nutrition plans?', a: 'Yes — nutrition guidance is generated alongside training, matched to each client’s stated goal and dietary preferences.' },
  { q: 'Do I need a BCA machine?', a: 'No. If a client already has a body composition report from any source, you can add it and Vytal will factor it into their assessment and progress view.' },
  { q: 'How does BCA work?', a: 'You add a client’s existing body composition report, and Vytal interprets it alongside their other data. It’s an analysis and interpretation aid, not a medical or diagnostic service.' },
  { q: 'What happens when I reach my client limit?', a: 'You’ll see a clear message when you try to add a client past your plan’s limit. Removing a client, or upgrading your plan, frees up capacity.' },
  { q: 'Can I upgrade my plan?', a: 'Yes — you can move to a higher-capacity plan as your roster grows.' },
  { q: 'What happens to an inactive client?', a: 'Today, a client only stops counting toward your plan’s capacity if you remove them from your roster — there isn’t a separate "inactive" state yet. We’re aware this is a gap and it’s on our roadmap.' },
  { q: 'Can gyms use these plans?', a: 'These plans are built for independent trainers managing their own roster. If you run a gym or a multi-trainer facility, Vytal for Gyms is a separate, dedicated path — book a demo to talk it through.' },
  { q: 'Does Vytal provide medical advice?', a: 'No. Vytal is an AI-assisted platform, not a medical service. Nothing it produces is certified medical, nutritional or health advice, diagnosis or treatment — always defer to qualified professional guidance for your clients where appropriate.' },
]

// Phase 6.5 Part 10 — Trainer FAQ. Every answer matches actual implementation
// (Phase 6.5 report Section 1) — including an honest answer on the
// "inactive client" question, since that capability doesn't exist yet.
export default function TrainerFaq() {
  const reduceMotion = useReducedMotion()

  return (
    <section className="w-full py-24 sm:py-28 lg:py-32 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto">
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.5 }}
          className="text-center mb-12"
        >
          <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: TRAINER_COLORS.accent }}>
            FAQ
          </div>
          <h2 className="font-syne font-black text-3xl sm:text-4xl text-white">Questions, answered honestly.</h2>
        </motion.div>

        <div className="space-y-3">
          {FAQS.map((f, i) => (
            <motion.details
              key={f.q}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.4, delay: reduceMotion ? 0 : Math.min(i * 0.03, 0.3) }}
              className="rounded-2xl p-5 group"
              style={glassCard}
            >
              <summary className="text-white/85 text-sm font-semibold cursor-pointer list-none flex items-center justify-between gap-4">
                {f.q}
                <span className="text-white/30 group-open:rotate-45 transition-transform shrink-0">+</span>
              </summary>
              <p className="text-white/50 text-sm leading-relaxed mt-3">{f.a}</p>
            </motion.details>
          ))}
        </div>
      </div>
    </section>
  )
}

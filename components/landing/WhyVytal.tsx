'use client'

import { motion } from 'framer-motion'

const pillars = [
  {
    icon: '⚡',
    title: 'Personalization in seconds',
    body: 'Upload a body composition report and Vytal generates workout guidance, nutrition and a fitness assessment in under a minute — no manual programming.',
  },
  {
    icon: '🎯',
    title: 'Built around the individual',
    body: 'Every plan reflects that person’s body data, goal, available equipment, dietary preferences and budget — not a generic template.',
  },
  {
    icon: '🏋️',
    title: 'Fits your existing workflow',
    body: 'Trainers and gym owners onboard members and view every plan in one place, without changing how they already run their floor.',
  },
  {
    icon: '💬',
    title: '24/7 AI assistance',
    body: 'Members can ask questions about their plan any time and get instant, context-aware answers from the AI assistant.',
  },
  {
    icon: '🏢',
    title: 'Made for fitness businesses',
    body: 'Multi-member dashboards, role-based access and per-gym management — designed for gyms, trainers and academies, not just solo users.',
  },
  {
    icon: '📊',
    title: 'Honest goal feasibility',
    body: 'Vytal flags unrealistic goal-and-timeline combinations and suggests a realistic timeframe instead of overpromising.',
  },
]

export default function WhyVytal() {
  return (
    <section className="relative w-full py-24 px-5 bg-black">
      <div className="max-w-6xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.6 }}
          className="text-center mb-14"
        >
          <h2 className="font-syne font-black text-3xl sm:text-4xl md:text-5xl text-white mb-4">
            Why Vytal?
          </h2>
          <p className="text-white/55 text-base max-w-2xl mx-auto">
            Personalization that used to take a trainer hours, delivered in seconds — and built for the
            way fitness businesses actually operate.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {pillars.map((p, i) => (
            <motion.div
              key={p.title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.5, delay: (i % 3) * 0.08 }}
              className="rounded-2xl p-6 h-full"
              style={{ background: 'rgba(13,13,13,0.8)', border: '1px solid #1a1a1a' }}
            >
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center text-xl mb-4"
                style={{ background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.25)' }}
              >
                {p.icon}
              </div>
              <h3 className="text-white font-semibold text-lg mb-2">{p.title}</h3>
              <p className="text-white/55 text-sm leading-relaxed">{p.body}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}

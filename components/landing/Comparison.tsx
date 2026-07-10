'use client'

import { motion } from 'framer-motion'

const rows: { label: string; traditional: string; vytal: string }[] = [
  {
    label: 'Time to build a plan',
    traditional: 'Hours of manual work per member',
    vytal: 'Generated in under a minute',
  },
  {
    label: 'Consistency across members',
    traditional: 'Varies by trainer and workload',
    vytal: 'Same structured process every time',
  },
  {
    label: 'Personalization at scale',
    traditional: 'Hard past a handful of clients',
    vytal: 'Every member gets an individual plan',
  },
  {
    label: 'Nutrition guidance',
    traditional: 'Often generic or skipped',
    vytal: 'Preference, budget and allergen-aware',
  },
  {
    label: 'Availability for questions',
    traditional: 'Only during sessions or hours',
    vytal: '24/7 AI assistant for members',
  },
  {
    label: 'Goal expectations',
    traditional: 'Easy to over-promise',
    vytal: 'Feasibility flagged up front',
  },
]

export default function Comparison() {
  return (
    <section className="relative w-full py-24 px-5 bg-black">
      <div className="max-w-5xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.6 }}
          className="text-center mb-12"
        >
          <h2 className="font-syne font-black text-3xl sm:text-4xl md:text-5xl text-white mb-4">
            Traditional personalization vs Vytal
          </h2>
          <p className="text-white/55 text-base max-w-2xl mx-auto">
            Vytal doesn&rsquo;t replace great coaches — it removes the manual work so they can personalize
            for everyone.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.6 }}
          className="overflow-hidden rounded-2xl"
          style={{ border: '1px solid #1a1a1a' }}
        >
          <div className="grid grid-cols-[1.1fr_1fr_1fr] text-xs sm:text-sm">
            <div className="p-4 sm:p-5" style={{ background: '#0d0d0d' }} />
            <div className="p-4 sm:p-5 font-semibold text-white/50" style={{ background: '#0d0d0d' }}>
              Traditional approach
            </div>
            <div
              className="p-4 sm:p-5 font-bold text-white"
              style={{ background: 'linear-gradient(135deg, rgba(59,130,246,0.18), rgba(34,211,238,0.12))' }}
            >
              With Vytal
            </div>

            {rows.map((r, i) => (
              <div key={r.label} className="contents">
                <div
                  className="p-4 sm:p-5 text-white/70 font-medium"
                  style={{ background: i % 2 ? 'rgba(255,255,255,0.015)' : 'transparent', borderTop: '1px solid #161616' }}
                >
                  {r.label}
                </div>
                <div
                  className="p-4 sm:p-5 text-white/45"
                  style={{ background: i % 2 ? 'rgba(255,255,255,0.015)' : 'transparent', borderTop: '1px solid #161616' }}
                >
                  {r.traditional}
                </div>
                <div
                  className="p-4 sm:p-5 text-white/85 flex items-start gap-2"
                  style={{ background: 'rgba(59,130,246,0.06)', borderTop: '1px solid #161616' }}
                >
                  <span className="mt-0.5 flex-shrink-0" style={{ color: '#22D3EE' }}>✓</span>
                  <span>{r.vytal}</span>
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  )
}

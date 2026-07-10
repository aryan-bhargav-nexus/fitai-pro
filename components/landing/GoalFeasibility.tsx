'use client'

import Link from 'next/link'
import { motion } from 'framer-motion'

export default function GoalFeasibility() {
  return (
    <section className="relative w-full py-24 px-5" style={{ background: '#060606' }}>
      <div className="max-w-5xl mx-auto">
        <div className="grid md:grid-cols-2 gap-10 items-center">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: '-80px' }}
            transition={{ duration: 0.6 }}
          >
            <span className="text-xs font-bold uppercase tracking-widest" style={{ color: '#22D3EE' }}>
              The honesty differentiator
            </span>
            <h2 className="font-syne font-black text-3xl sm:text-4xl md:text-5xl text-white mt-3 mb-5">
              Vytal tells people what&rsquo;s actually achievable
            </h2>
            <p className="text-white/55 text-base leading-relaxed mb-4">
              Most tools happily accept any goal and any deadline. Vytal checks whether a goal and
              timeline are realistic for that person&rsquo;s body data — and if they aren&rsquo;t, it says so and
              suggests a healthier, more achievable timeframe.
            </p>
            <p className="text-white/40 text-sm leading-relaxed">
              That builds trust with members and keeps expectations grounded, instead of setting people
              up to be disappointed.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: '-80px' }}
            transition={{ duration: 0.6 }}
            className="rounded-2xl p-7"
            style={{ background: 'rgba(13,13,13,0.9)', border: '1px solid #1a1a1a' }}
          >
            <span className="text-[11px] uppercase tracking-widest text-white/30">Sample assessment</span>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl p-4" style={{ background: '#0a0a0a', border: '1px solid #1a1a1a' }}>
                <div className="text-white/35 text-[11px] uppercase tracking-wider mb-1">Goal</div>
                <div className="text-white font-semibold">Lose 20&nbsp;kg</div>
              </div>
              <div className="rounded-xl p-4" style={{ background: '#0a0a0a', border: '1px solid #1a1a1a' }}>
                <div className="text-white/35 text-[11px] uppercase tracking-wider mb-1">Timeline</div>
                <div className="text-white font-semibold">8 weeks</div>
              </div>
            </div>

            <div
              className="mt-3 rounded-xl p-4 flex items-start gap-3"
              style={{ background: 'rgba(239,68,68,0.06)', border: '1px solid rgba(239,68,68,0.25)' }}
            >
              <span className="text-lg leading-none mt-0.5" style={{ color: '#f87171' }}>⚠</span>
              <div>
                <div className="text-[#f87171] text-sm font-semibold">Reconsider this timeline</div>
                <p className="text-white/50 text-xs mt-1 leading-relaxed">
                  Losing 20&nbsp;kg in 8 weeks is not realistic or safe. That pace risks muscle loss and
                  is very hard to sustain.
                </p>
              </div>
            </div>

            <div
              className="mt-3 rounded-xl p-4 flex items-start gap-3"
              style={{ background: 'rgba(34,211,238,0.06)', border: '1px solid rgba(34,211,238,0.25)' }}
            >
              <span className="text-lg leading-none mt-0.5" style={{ color: '#22D3EE' }}>✓</span>
              <div>
                <div className="text-[#22D3EE] text-sm font-semibold">Suggested realistic timeframe</div>
                <p className="text-white/50 text-xs mt-1 leading-relaxed">
                  Around 5&ndash;6 months at a steady, sustainable rate — with a plan built to protect
                  muscle along the way.
                </p>
              </div>
            </div>

            <p className="text-white/25 text-[10px] mt-4">Illustrative sample — not medical advice.</p>
          </motion.div>
        </div>

        <div className="text-center mt-12">
          <Link
            href="/demo"
            className="inline-block px-7 py-3.5 rounded-full font-semibold text-white text-sm transition-colors"
            style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.15)' }}
          >
            Explore a sample plan →
          </Link>
        </div>
      </div>
    </section>
  )
}

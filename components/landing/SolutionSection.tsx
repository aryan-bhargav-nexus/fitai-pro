'use client'

import { motion, useInView, useScroll, useTransform } from 'framer-motion'
import { useRef } from 'react'

function DashboardMockup() {
  return (
    <div
      className="w-full rounded-2xl overflow-hidden"
      style={{
        background: '#0a0a0a',
        border: '1px solid #1a1a1a',
        boxShadow: '0 40px 80px rgba(0,0,0,0.8), 0 0 0 1px rgba(180,255,58,0.1)',
      }}
    >
      <div className="flex items-center gap-2 px-4 py-3" style={{ borderBottom: '1px solid #1a1a1a', background: '#111' }}>
        <div className="w-3 h-3 rounded-full bg-red-500/60" />
        <div className="w-3 h-3 rounded-full bg-yellow-500/60" />
        <div className="w-3 h-3 rounded-full bg-green-500/60" />
        <div
          className="flex-1 mx-4 rounded-full px-3 py-1 text-xs text-white/30 font-mono"
          style={{ background: '#0a0a0a', border: '1px solid #1a1a1a' }}
        >
          app.fitaipro.com/member-dashboard
        </div>
      </div>

      <div className="p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <div className="text-white font-syne font-bold text-lg">Good morning, Alex 👋</div>
            <div className="text-white/40 text-sm">Your personalised plan is ready</div>
          </div>
          <div
            className="px-3 py-1 rounded-full text-xs font-semibold"
            style={{ background: 'rgba(180,255,58,0.15)', color: '#B4FF3A', border: '1px solid rgba(180,255,58,0.3)' }}
          >
            ✦ Plan Active
          </div>
        </div>

        <div className="grid grid-cols-4 gap-3 mb-6">
          {[
            { label: 'Body Fat', value: '18.4%', change: '↓ Goal: 14%' },
            { label: 'Muscle Mass', value: '67.2 kg', change: '↑ Great' },
            { label: 'BMR', value: '1,847 kcal', change: 'Baseline' },
            { label: 'InBody Score', value: '74', change: '↑ Above avg' },
          ].map((m, i) => (
            <div
              key={i}
              className="rounded-xl p-3"
              style={{ background: '#111', border: '1px solid #1a1a1a' }}
            >
              <div className="text-white/40 text-[10px] uppercase tracking-wider mb-1">{m.label}</div>
              <div className="font-mono font-bold text-sm" style={{ color: '#B4FF3A' }}>{m.value}</div>
              <div className="text-white/30 text-[10px] mt-1">{m.change}</div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-3">
          {['Assessment', 'Workout Plan', 'Nutrition'].map((tab, i) => (
            <div
              key={i}
              className="rounded-xl p-4 text-center"
              style={{
                background: i === 1 ? 'rgba(180,255,58,0.1)' : '#111',
                border: i === 1 ? '1px solid rgba(180,255,58,0.3)' : '1px solid #1a1a1a',
              }}
            >
              <div className="text-lg mb-1">{['📋', '🏋️', '🥗'][i]}</div>
              <div
                className="text-xs font-semibold"
                style={{ color: i === 1 ? '#B4FF3A' : 'rgba(255,255,255,0.5)' }}
              >
                {tab}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export default function SolutionSection() {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-100px' })
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const y = useTransform(scrollYProgress, [0, 1], [40, -40])

  const badges = [
    { icon: '⚡', text: '30 sec plan generation', pos: '-top-4 -left-8' },
    { icon: '🎯', text: '100% personalised', pos: 'top-1/3 -right-10' },
    { icon: '📊', text: 'InBody integrated', pos: '-bottom-4 -left-6' },
  ]

  return (
    <section ref={ref} className="py-24 px-4 overflow-hidden">
      <div className="max-w-6xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6 }}
          className="text-center mb-16"
        >
          <span
            className="inline-block px-4 py-1.5 rounded-full text-xs font-semibold tracking-widest uppercase mb-6"
            style={{ background: 'rgba(180,255,58,0.1)', border: '1px solid rgba(180,255,58,0.3)', color: '#B4FF3A' }}
          >
            The Solution
          </span>
          <h2 className="font-syne font-black text-4xl md:text-5xl text-white">
            FitAI Pro does it all.{' '}
            <span style={{
              background: 'linear-gradient(135deg, #B4FF3A, #34D399)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}>
              Instantly.
            </span>
          </h2>
        </motion.div>

        <motion.div
          style={{ y }}
          className="relative max-w-4xl mx-auto"
        >
          {badges.map((b, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={inView ? { opacity: 1, scale: 1 } : {}}
              transition={{ duration: 0.5, delay: 0.4 + i * 0.2 }}
              className={`absolute ${b.pos} z-10 hidden lg:flex items-center gap-2 px-3 py-2 rounded-xl whitespace-nowrap text-xs font-semibold`}
              style={{
                background: 'rgba(17,17,17,0.95)',
                border: '1px solid rgba(180,255,58,0.4)',
                color: '#B4FF3A',
                backdropFilter: 'blur(10px)',
                boxShadow: '0 0 20px rgba(180,255,58,0.2)',
              }}
            >
              <span>{b.icon}</span>
              {b.text}
            </motion.div>
          ))}

          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={inView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.8, delay: 0.2 }}
          >
            <DashboardMockup />
          </motion.div>
        </motion.div>
      </div>
    </section>
  )
}

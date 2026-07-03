'use client'

import { motion, useInView } from 'framer-motion'
import { useRef } from 'react'

const benefits = [
  { icon: '✓', text: 'No more manual plan writing — ever' },
  { icon: '✓', text: 'Every member gets a professional plan from day one' },
  { icon: '✓', text: 'Trainer time freed up for actual training' },
  { icon: '✓', text: 'Members stay longer with personalised plans' },
  { icon: '✓', text: 'Full visibility into every member\'s data' },
  { icon: '✓', text: 'Instant automated reports straight to trainers' },
]

function GymDashboardMockup() {
  const members = [
    { name: 'Alex Johnson', goal: 'Fat Loss', score: 74, status: 'Active' },
    { name: 'Sarah Kim', goal: 'Muscle Gain', score: 81, status: 'Active' },
    { name: 'James Patel', goal: 'Strength', score: 68, status: 'Active' },
    { name: 'Emma Watson', goal: 'Fitness', score: 77, status: 'New' },
  ]

  return (
    <div
      className="w-full rounded-2xl overflow-hidden"
      style={{ background: '#0a0a0a', border: '1px solid #1a1a1a', boxShadow: '0 30px 60px rgba(0,0,0,0.6)' }}
    >
      <div className="px-6 py-4 border-b border-white/5 flex items-center justify-between">
        <div>
          <div className="text-white font-syne font-bold">Elite Fitness London</div>
          <div className="text-white/30 text-xs">Gym Dashboard</div>
        </div>
        <button
          className="px-4 py-2 rounded-xl text-xs font-semibold text-black"
          style={{ background: 'linear-gradient(135deg, #B4FF3A, #34D399)' }}
        >
          + Add Member
        </button>
      </div>

      <div className="grid grid-cols-4 gap-3 p-4">
        {[
          { label: 'Total Members', value: '47' },
          { label: 'Plans Generated', value: '47' },
          { label: 'This Month', value: '12' },
          { label: 'Avg Score', value: '75' },
        ].map((s, i) => (
          <div key={i} className="rounded-xl p-3 text-center" style={{ background: '#111', border: '1px solid #1a1a1a' }}>
            <div className="font-mono font-bold text-lg" style={{ color: '#B4FF3A' }}>{s.value}</div>
            <div className="text-white/30 text-[10px] mt-1">{s.label}</div>
          </div>
        ))}
      </div>

      <div className="px-4 pb-4">
        <div className="rounded-xl overflow-hidden" style={{ border: '1px solid #1a1a1a' }}>
          <div className="grid grid-cols-4 px-4 py-2 text-[10px] font-semibold uppercase tracking-wider" style={{ background: '#111', color: 'rgba(255,255,255,0.3)' }}>
            <span>Name</span>
            <span>Goal</span>
            <span>Score</span>
            <span>Status</span>
          </div>
          {members.map((m, i) => (
            <div key={i} className="grid grid-cols-4 px-4 py-3 border-t text-xs items-center" style={{ borderColor: '#1a1a1a' }}>
              <span className="text-white font-medium">{m.name}</span>
              <span style={{ color: 'rgba(255,255,255,0.4)' }}>{m.goal}</span>
              <span className="font-mono font-bold" style={{ color: '#B4FF3A' }}>{m.score}</span>
              <span
                className="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold w-fit"
                style={{
                  background: m.status === 'New' ? 'rgba(180,255,58,0.15)' : 'rgba(34,197,94,0.1)',
                  color: m.status === 'New' ? '#B4FF3A' : '#4ade80',
                  border: m.status === 'New' ? '1px solid rgba(180,255,58,0.3)' : '1px solid rgba(34,197,94,0.2)',
                }}
              >
                {m.status}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export default function ForGymsSection() {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-100px' })

  return (
    <section id="for-gyms" ref={ref} className="py-24 px-4">
      <div className="max-w-6xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          className="text-center mb-16"
        >
          <h2 className="font-syne font-black text-4xl md:text-5xl text-white mb-4">
            Built for gym owners
          </h2>
          <p className="text-white/50 text-lg">Everything you need. Nothing you don't.</p>
        </motion.div>

        <div className="grid md:grid-cols-2 gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            animate={inView ? { opacity: 1, x: 0 } : {}}
            transition={{ duration: 0.7 }}
          >
            <div className="space-y-4">
              {benefits.map((b, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -20 }}
                  animate={inView ? { opacity: 1, x: 0 } : {}}
                  transition={{ duration: 0.5, delay: 0.1 + i * 0.1 }}
                  className="flex items-center gap-4"
                >
                  <div
                    className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold text-black"
                    style={{ background: 'linear-gradient(135deg, #B4FF3A, #34D399)' }}
                  >
                    {b.icon}
                  </div>
                  <span className="text-white/80 text-base">{b.text}</span>
                </motion.div>
              ))}
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 30 }}
            animate={inView ? { opacity: 1, x: 0 } : {}}
            transition={{ duration: 0.7, delay: 0.2 }}
          >
            <GymDashboardMockup />
          </motion.div>
        </div>
      </div>
    </section>
  )
}

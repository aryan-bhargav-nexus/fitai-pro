'use client'

import { motion } from 'framer-motion'
import { useInView } from 'framer-motion'
import { useRef } from 'react'

const problems = [
  {
    icon: '⏱️',
    stat: '2-3 hours',
    text: 'writing each member\'s plan manually',
    desc: 'Trainers spend hours creating plans that could be generated in seconds, stealing time from actual coaching.',
  },
  {
    icon: '📊',
    stat: 'Generic plans',
    text: 'that don\'t use InBody data',
    desc: 'Members receive cookie-cutter programmes with no reference to their actual body composition metrics.',
  },
  {
    icon: '🗑️',
    stat: 'Members forget',
    text: 'their plans within a week',
    desc: 'Paper plans get lost, PDFs go unread, and members fall off because they lack ongoing support.',
  },
]

export default function ProblemSection() {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-100px' })

  return (
    <section ref={ref} className="py-24 px-4 max-w-6xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={inView ? { opacity: 1, y: 0 } : {}}
        transition={{ duration: 0.6 }}
        className="text-center mb-16"
      >
        <span
          className="inline-block px-4 py-1.5 rounded-full text-xs font-semibold tracking-widest uppercase mb-6"
          style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', color: '#f87171' }}
        >
          The Problem
        </span>
        <h2 className="font-syne font-black text-4xl md:text-5xl text-white">
          Your trainers are drowning
          <br />
          <span style={{ color: '#f87171' }}>in paperwork</span>
        </h2>
      </motion.div>

      <div className="grid md:grid-cols-3 gap-6 mb-16">
        {problems.map((p, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 30 }}
            animate={inView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.6, delay: 0.1 + i * 0.15 }}
            className="relative rounded-2xl p-6 overflow-hidden"
            style={{
              background: 'rgba(239,68,68,0.05)',
              border: '1px solid rgba(239,68,68,0.15)',
            }}
          >
            <div className="text-3xl mb-4">{p.icon}</div>
            <div className="text-xl font-bold text-white mb-1">{p.stat}</div>
            <div className="text-red-400 font-semibold mb-3">{p.text}</div>
            <p className="text-white/50 text-sm leading-relaxed">{p.desc}</p>
          </motion.div>
        ))}
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={inView ? { opacity: 1, y: 0 } : {}}
        transition={{ duration: 0.6, delay: 0.6 }}
        className="flex flex-col items-center gap-3"
      >
        <div className="text-white/40 text-sm">There is a better way</div>
        <div
          className="w-px h-16"
          style={{ background: 'linear-gradient(to bottom, rgba(201,168,76,0.6), transparent)' }}
        />
        <div
          className="w-3 h-3 rounded-full"
          style={{ background: '#C9A84C', boxShadow: '0 0 12px rgba(201,168,76,0.8)' }}
        />
      </motion.div>
    </section>
  )
}

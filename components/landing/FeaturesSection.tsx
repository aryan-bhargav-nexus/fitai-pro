'use client'

import { motion, useInView } from 'framer-motion'
import { useRef, useState } from 'react'

const features = [
  {
    icon: '⚡',
    title: '30 Second Plans',
    desc: 'Complete workout + nutrition plans generated the moment a member submits their InBody report.',
  },
  {
    icon: '🧬',
    title: 'InBody AI Scanner',
    desc: 'Upload any InBody printout photo. Our AI reads every metric and builds plans around real data.',
  },
  {
    icon: '💬',
    title: '24/7 AI Trainer',
    desc: 'Members chat with their personal AI trainer anytime. Questions about their plan answered instantly.',
  },
  {
    icon: '📋',
    title: 'Trainer Assessments',
    desc: 'Professional grade assessments your trainers would spend hours writing — done in seconds.',
  },
  {
    icon: '🏆',
    title: 'Gym Owner Dashboard',
    desc: 'See every member, every plan, every metric in one clean dashboard. Full visibility, zero admin.',
  },
  {
    icon: '📧',
    title: 'Automated Reporting',
    desc: 'Trainers get a full PDF report the moment a member\'s plans are generated. Zero manual work.',
  },
]

function FeatureCard({ feature, index, inView }: { feature: typeof features[0], index: number, inView: boolean }) {
  const [tilt, setTilt] = useState({ x: 0, y: 0 })
  const [hovered, setHovered] = useState(false)
  const cardRef = useRef<HTMLDivElement>(null)

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current) return
    const rect = cardRef.current.getBoundingClientRect()
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    const dx = (e.clientX - cx) / (rect.width / 2)
    const dy = (e.clientY - cy) / (rect.height / 2)
    setTilt({ x: dy * -10, y: dx * 10 })
  }

  return (
    <motion.div
      ref={cardRef}
      initial={{ opacity: 0, y: 30 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.6, delay: index * 0.1 }}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => { setTilt({ x: 0, y: 0 }); setHovered(false) }}
      style={{
        transform: hovered
          ? `perspective(1000px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg) translateZ(10px)`
          : 'perspective(1000px) rotateX(0) rotateY(0) translateZ(0)',
        transition: hovered ? 'transform 0.1s ease-out' : 'transform 0.4s ease-out',
        background: hovered ? 'rgba(17,17,17,1)' : '#111',
        border: hovered ? '1px solid rgba(201,168,76,0.4)' : '1px solid #1a1a1a',
        boxShadow: hovered ? '0 0 30px rgba(201,168,76,0.15), 0 20px 40px rgba(0,0,0,0.4)' : '0 4px 20px rgba(0,0,0,0.2)',
        borderRadius: 20,
        padding: 28,
        cursor: 'default',
      }}
    >
      <div
        className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl mb-5"
        style={{
          background: hovered ? 'rgba(201,168,76,0.15)' : 'rgba(201,168,76,0.08)',
          border: '1px solid rgba(201,168,76,0.2)',
          transition: 'all 0.3s',
        }}
      >
        {feature.icon}
      </div>
      <h3
        className="font-syne font-bold text-lg mb-3"
        style={{ color: hovered ? '#C9A84C' : '#fff', transition: 'color 0.3s' }}
      >
        {feature.title}
      </h3>
      <p className="text-white/50 text-sm leading-relaxed">{feature.desc}</p>
    </motion.div>
  )
}

export default function FeaturesSection() {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-100px' })

  return (
    <section id="features" ref={ref} className="py-24 px-4">
      <div className="max-w-6xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6 }}
          className="text-center mb-16"
        >
          <h2 className="font-syne font-black text-4xl md:text-5xl text-white mb-4">
            Everything your gym needs
          </h2>
          <p className="text-white/50 text-lg max-w-xl mx-auto">
            One platform. Every tool. Zero admin.
          </p>
        </motion.div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {features.map((f, i) => (
            <FeatureCard key={i} feature={f} index={i} inView={inView} />
          ))}
        </div>
      </div>
    </section>
  )
}

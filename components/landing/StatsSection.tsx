'use client'

import { motion, useInView } from 'framer-motion'
import { useRef, useEffect, useState } from 'react'

const stats = [
  { value: '30', suffix: ' sec', label: 'Average plan generation time' },
  { value: '100', suffix: '%', label: 'Personalised to InBody data' },
  { value: '3', suffix: 'x', label: 'Faster than manual planning' },
  { value: '24/7', suffix: '', label: 'AI trainer availability' },
]

function CountUp({ target, suffix, started }: { target: string; suffix: string; started: boolean }) {
  const [display, setDisplay] = useState('0')
  const num = parseInt(target)

  useEffect(() => {
    if (!started || isNaN(num)) {
      setDisplay(target)
      return
    }
    let start = 0
    const duration = 2000
    const step = duration / num
    const interval = setInterval(() => {
      start += 1
      setDisplay(String(start))
      if (start >= num) {
        clearInterval(interval)
        setDisplay(target)
      }
    }, step)
    return () => clearInterval(interval)
  }, [started, target, num])

  return (
    <span>
      {display}
      {suffix}
    </span>
  )
}

export default function StatsSection() {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-100px' })

  return (
    <section
      ref={ref}
      className="py-24 px-4"
      style={{
        background: 'linear-gradient(135deg, rgba(201,168,76,0.05) 0%, rgba(0,0,0,0) 50%, rgba(201,168,76,0.03) 100%)',
        borderTop: '1px solid #1a1a1a',
        borderBottom: '1px solid #1a1a1a',
      }}
    >
      <div className="max-w-5xl mx-auto">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 md:gap-4">
          {stats.map((stat, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 30 }}
              animate={inView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.6, delay: i * 0.1 }}
              className="text-center"
            >
              <div
                className="font-mono font-black text-5xl md:text-6xl mb-3"
                style={{
                  background: 'linear-gradient(135deg, #C9A84C, #E8C97A)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                }}
              >
                <CountUp target={stat.value} suffix={stat.suffix} started={inView} />
              </div>
              <div className="text-white/50 text-sm">{stat.label}</div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}

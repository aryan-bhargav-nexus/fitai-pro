'use client'

import { motion } from 'framer-motion'
import dynamic from 'next/dynamic'

const DNAHelix = dynamic(() => import('./DNAHelix'), {
  ssr: false,
  loading: () => <div className="absolute inset-0 bg-black" />,
})

const words = ['The', 'Future', 'of', 'Gym', 'Member', 'Onboarding']

export default function HeroSection() {
  const scrollDown = () => {
    window.scrollBy({ top: window.innerHeight, behavior: 'smooth' })
  }

  return (
    <section className="relative w-full h-screen min-h-[700px] flex flex-col items-center justify-center overflow-hidden">
      <DNAHelix />

      <div
        className="absolute inset-0"
        style={{
          background: 'radial-gradient(ellipse 80% 60% at 50% 50%, rgba(59,130,246,0.06) 0%, transparent 70%)',
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background: 'linear-gradient(to bottom, rgba(0,0,0,0.3) 0%, rgba(0,0,0,0) 40%, rgba(0,0,0,0.6) 100%)',
        }}
      />

      <div className="relative z-10 flex flex-col items-center text-center px-4 max-w-5xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="mb-8 flex items-center gap-3"
        >
          <div className="relative flex items-center justify-center">
            <div
              className="absolute inset-0 rounded-full"
              style={{
                background: 'rgba(59,130,246,0.2)',
                animation: 'ping 2s cubic-bezier(0,0,0.2,1) infinite',
                transform: 'scale(1.8)',
              }}
            />
            <div
              className="relative flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium"
              style={{
                background: 'rgba(59,130,246,0.12)',
                border: '1px solid rgba(59,130,246,0.4)',
                color: '#22D3EE',
              }}
            >
              <span>✦</span>
              <span>Powered by Gemini AI</span>
            </div>
          </div>
        </motion.div>

        <h1 className="font-syne font-black text-[2rem] sm:text-5xl md:text-7xl lg:text-8xl leading-[1.05] mb-8 flex flex-wrap justify-center gap-x-2 sm:gap-x-4 gap-y-1 break-words">
          {words.map((word, i) => (
            <motion.span
              key={i}
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.4 + i * 0.1, ease: [0.25, 0.46, 0.45, 0.94] }}
              style={{
                background: i < 3
                  ? 'linear-gradient(135deg, #3B82F6 0%, #22D3EE 50%, #ffffff 100%)'
                  : 'linear-gradient(135deg, #ffffff 0%, #3B82F6 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
              }}
            >
              {word}
            </motion.span>
          ))}
        </h1>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 1.0 }}
          className="text-white/60 text-base sm:text-lg md:text-xl max-w-2xl leading-relaxed mb-10"
        >
          Generate personalised workout plans, nutrition guides and trainer assessments in under{' '}
          <span style={{ color: '#3B82F6' }}>30 seconds</span> — automatically, every time a new member joins
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 1.2 }}
          className="flex flex-col sm:flex-row gap-4 items-center"
        >
          <button
            onClick={scrollDown}
            className="flex items-center gap-2 px-8 py-4 rounded-full font-semibold text-black text-base transition-all duration-300"
            style={{
              background: 'linear-gradient(135deg, #3B82F6, #22D3EE)',
              boxShadow: '0 0 30px rgba(59,130,246,0.4)',
            }}
            onMouseEnter={e => (e.currentTarget.style.boxShadow = '0 0 50px rgba(59,130,246,0.7)')}
            onMouseLeave={e => (e.currentTarget.style.boxShadow = '0 0 30px rgba(59,130,246,0.4)')}
          >
            See How It Works
          </button>

        </motion.div>
      </div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.8, duration: 0.8 }}
        className="absolute bottom-10 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 cursor-pointer"
        onClick={scrollDown}
      >
        <span className="text-white/30 text-xs tracking-widest uppercase">Scroll</span>
        <div className="w-px h-12 relative overflow-hidden">
          <div
            className="absolute inset-0 w-full"
            style={{
              background: 'linear-gradient(to bottom, #3B82F6, transparent)',
              animation: 'scrollPulse 2s ease-in-out infinite',
            }}
          />
        </div>
        <style>{`
          @keyframes scrollPulse {
            0% { transform: translateY(-100%); opacity: 1; }
            100% { transform: translateY(100%); opacity: 0; }
          }
          @keyframes ping {
            75%, 100% { transform: scale(2); opacity: 0; }
          }
        `}</style>
      </motion.div>
    </section>
  )
}

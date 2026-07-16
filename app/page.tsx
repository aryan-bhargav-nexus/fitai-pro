'use client'

import { motion, useReducedMotion } from 'framer-motion'
import GatewayNav from '@/components/gateway/GatewayNav'
import GatewayBackdrop from '@/components/gateway/GatewayBackdrop'
import GatewayChoiceCards from '@/components/gateway/GatewayChoiceCards'

// Homepage gateway — a brand-strategy page, not a marketing page. `/`
// introduces Vytal as one intelligence platform before any gym- or
// individual-specific language, then lets the visitor choose which
// experience to enter (HomeStoryExperience at `/gyms`, unchanged; the
// private-beta waitlist at `/individual`, unchanged). No scrolling, no
// gym-specific copy here — that all lives one decision deeper, at /gyms.
// Metadata for `/` comes from app/layout.tsx's defaults, same pattern the
// old homepage used.
export default function GatewayPage() {
  const reduceMotion = useReducedMotion()

  return (
    <main className="relative min-h-screen flex flex-col items-center justify-center overflow-hidden px-4 sm:px-6 py-28" style={{ background: '#050608' }}>
      <GatewayBackdrop />
      <GatewayNav />

      <div className="relative z-10 flex flex-col items-center text-center max-w-2xl mx-auto mb-14">
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-xs font-bold uppercase tracking-[0.2em] mb-5"
          style={{ color: '#3B82F6' }}
        >
          One Intelligence Platform
        </motion.div>

        <motion.h1
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.05 }}
          className="font-syne font-black text-4xl sm:text-5xl md:text-6xl text-white leading-[1.05] mb-6"
        >
          The Intelligence Layer for Fitness.
        </motion.h1>

        <motion.p
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.14 }}
          className="text-white/45 text-sm sm:text-base leading-relaxed max-w-lg"
        >
          Vytal transforms assessments, recovery, nutrition, attendance and progress into continuous
          intelligence that helps people make better decisions.
        </motion.p>
      </div>

      <motion.div
        id="choose"
        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.22 }}
        className="relative z-10 text-xs font-bold uppercase tracking-[0.2em] mb-6 scroll-mt-24"
        style={{ color: 'rgba(255,255,255,0.35)' }}
      >
        Choose Your Experience
      </motion.div>

      <div className="relative z-10">
        <GatewayChoiceCards />
      </div>
    </main>
  )
}

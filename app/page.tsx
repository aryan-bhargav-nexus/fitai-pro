'use client'

import { motion, useReducedMotion } from 'framer-motion'
import GatewayNav from '@/components/gateway/GatewayNav'
import GatewayBackdrop from '@/components/gateway/GatewayBackdrop'
import GatewayChoiceCards from '@/components/gateway/GatewayChoiceCards'

// Homepage gateway restructure — `/` no longer renders the B2B marketing
// site directly (HomeStoryExperience moved to `/gyms`, unchanged). This is
// a brand page: one intelligence platform, two experiences. No long
// marketing copy, no scrolling homepage — the visitor picks a path first.
// Metadata for `/` comes from app/layout.tsx's defaults (updated alongside
// this page to describe the gateway), same pattern the old homepage used.
export default function GatewayPage() {
  const reduceMotion = useReducedMotion()

  return (
    <main className="relative min-h-screen flex flex-col items-center justify-center overflow-hidden px-4 sm:px-6 py-28" style={{ background: '#050608' }}>
      <GatewayBackdrop />
      <GatewayNav />

      <div className="relative z-10 flex flex-col items-center text-center max-w-2xl mx-auto mb-12">
        <motion.h1
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="font-syne font-black text-4xl sm:text-5xl md:text-6xl text-white leading-[1.05] mb-4"
        >
          One Intelligence Platform.
        </motion.h1>

        <motion.p
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.08 }}
          className="text-white/60 text-lg sm:text-xl font-medium mb-5"
        >
          Built for every fitness journey.
        </motion.p>

        <motion.p
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.16 }}
          className="text-white/40 text-sm sm:text-base leading-relaxed max-w-lg"
        >
          Whether you manage a gym or you&rsquo;re training for yourself, Vytal turns fitness data into
          meaningful intelligence that helps people make better decisions.
        </motion.p>
      </div>

      <div className="relative z-10">
        <GatewayChoiceCards />
      </div>
    </main>
  )
}

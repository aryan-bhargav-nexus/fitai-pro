'use client'

import { motion, useReducedMotion } from 'framer-motion'
import GatewayNav from '@/components/gateway/GatewayNav'
import GatewayBackdrop from '@/components/gateway/GatewayBackdrop'
import GatewayPanel from '@/components/gateway/GatewayPanel'
import Wordmark from '@/components/home-story/shared/Wordmark'

// The homepage IS the choice — not a marketing page with two buttons at the
// bottom. Logo, one sentence, then two full-height panels that ARE the
// hero: Apple choosing a device, Netflix asking who's watching, Stripe
// asking business or developer. Almost no scroll, almost no copy — the
// gym experience (HomeStoryExperience, unchanged) and the individual
// waitlist (unchanged) both live one click away, at /gyms and /individual.
export default function GatewayPage() {
  const reduceMotion = useReducedMotion()

  return (
    <main className="relative h-screen min-h-screen flex flex-col overflow-hidden" style={{ background: '#050608' }}>
      <GatewayBackdrop />
      <GatewayNav />

      <div className="relative z-10 flex flex-col items-center text-center pt-10 sm:pt-12 pb-6 px-4 shrink-0">
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <Wordmark size="md" href={null} />
        </motion.div>
        <motion.p
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="mt-3 text-white/45 text-sm sm:text-base"
        >
          One platform. Two journeys. Choose yours.
        </motion.p>
      </div>

      <div className="relative z-10 flex-1 grid sm:grid-cols-2 min-h-0">
        <GatewayPanel
          href="/gyms"
          title="For Gyms & Personal Trainers"
          line="Continuous intelligence for every member or client you coach."
          cta="Explore Vytal for Gyms & Trainers"
          accent="#3B82F6"
          accentSoft="rgba(59,130,246,0.16)"
          delay={0.2}
        />
        <GatewayPanel
          href="/individual"
          title="For Individuals"
          line="Your own training, nutrition and AI companion — built around you."
          cta="Explore Vytal Individual"
          accent="#10B981"
          accentSoft="rgba(16,185,129,0.16)"
          seam
          delay={0.28}
        />
      </div>
    </main>
  )
}

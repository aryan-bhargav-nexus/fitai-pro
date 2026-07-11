'use client'

import Link from 'next/link'
import { motion } from 'framer-motion'
import HomeJourney from './HomeJourney'
import NetworkSphere from './NetworkSphere'
import ProductDemo from '@/components/landing/ProductDemo'
import WhyVytal from '@/components/landing/WhyVytal'
import GoalFeasibility from '@/components/landing/GoalFeasibility'
import Comparison from '@/components/landing/Comparison'
import FoundingPartner from '@/components/landing/FoundingPartner'
import Footer from '@/components/landing/Footer'

export default function HomeHub() {
  return (
    <main className="bg-black">
      {/* minimal nav */}
      <nav className="fixed top-0 left-0 right-0 z-50 px-5 py-4 flex items-center justify-between" style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(16px)' }}>
        <Link href="/" className="font-syne font-black text-3xl sm:text-4xl" style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
          Vytal
        </Link>
        <Link href="/login" className="text-sm text-white/60 hover:text-white transition-colors">Login</Link>
      </nav>

      <section className="relative w-full min-h-screen flex flex-col items-center justify-center overflow-hidden px-4 py-28">
        <NetworkSphere />
        <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 80% 60% at 50% 40%, rgba(59,130,246,0.08) 0%, transparent 70%)' }} />
        <div className="absolute inset-0" style={{ background: 'linear-gradient(to bottom, rgba(0,0,0,0.4) 0%, rgba(0,0,0,0) 35%, rgba(0,0,0,0.85) 100%)' }} />

        <div className="relative z-10 w-full max-w-5xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.1 }}
            className="mb-5 inline-block px-4 py-2 rounded-full text-sm font-medium"
            style={{ background: 'rgba(59,130,246,0.12)', border: '1px solid rgba(59,130,246,0.4)', color: '#22D3EE' }}
          >
            ✦ Built for gyms &amp; studios
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.2 }}
            className="font-syne font-black text-[2.4rem] sm:text-6xl md:text-7xl leading-[1.03] mb-5"
            style={{ background: 'linear-gradient(135deg, #ffffff 0%, #3B82F6 130%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}
          >
            Personalize every member.<br />Keep every member.
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.35 }}
            className="text-white/60 text-base sm:text-xl max-w-2xl mx-auto mb-8 leading-relaxed"
          >
            Generic plans lose members. Vytal turns each member&rsquo;s body scan into a personalised
            workout, nutrition plan and 24/7 AI assistant in <span className="text-white font-semibold">30 seconds</span> — so every member
            sees progress and renews. <span className="text-white font-semibold">No extra trainers. No extra hours.</span>
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.42 }}
            className="flex flex-col sm:flex-row items-center justify-center gap-3"
          >
            <Link
              href="/gyms"
              className="px-7 py-3.5 rounded-full font-semibold text-black text-sm sm:text-base"
              style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)', boxShadow: '0 0 30px rgba(59,130,246,0.35)' }}
            >
              Book a Live Demo →
            </Link>
            <Link
              href="#founding-partner"
              className="px-7 py-3.5 rounded-full font-semibold text-white text-sm sm:text-base transition-colors"
              style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.15)' }}
            >
              Become a Founding Partner
            </Link>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6, delay: 0.6 }}
            className="mt-9 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-white/50 text-sm sm:text-base"
          >
            <span>⚡ Onboard a member in 30 seconds</span>
            <span className="hidden sm:inline text-white/20">•</span>
            <span>🎯 A personalised plan for every member</span>
            <span className="hidden sm:inline text-white/20">•</span>
            <span>📉 No extra trainers, no extra hours</span>
          </motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: 1.1 }}
          className="absolute bottom-8 left-1/2 -translate-x-1/2 text-white/30 text-xs flex flex-col items-center gap-2"
        >
          <span>See how it works</span>
          <span className="text-lg">↓</span>
        </motion.div>
      </section>

      <HomeJourney />

      <ProductDemo />
      <WhyVytal />
      <GoalFeasibility />
      <Comparison />
      <FoundingPartner />

      <Footer />
    </main>
  )
}

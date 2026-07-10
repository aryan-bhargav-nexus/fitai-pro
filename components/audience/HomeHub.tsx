'use client'

import Link from 'next/link'
import { motion } from 'framer-motion'
import { audienceList } from '@/lib/audiences'
import HomeJourney from './HomeJourney'
import NetworkSphere from './NetworkSphere'
import ProductDemo from '@/components/landing/ProductDemo'
import WhyVytal from '@/components/landing/WhyVytal'
import GoalFeasibility from '@/components/landing/GoalFeasibility'
import Comparison from '@/components/landing/Comparison'
import FoundingPartner from '@/components/landing/FoundingPartner'
import Footer from '@/components/landing/Footer'

const taglines: Record<string, string> = {
  gyms: 'Onboard every member in 30 seconds.',
  trainers: 'Scale your coaching without scaling your hours.',
  academies: 'Sport-specific performance for every athlete.',
  individuals: 'Your own AI coach, built around your body.',
}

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
            ✦ Powered by Gemini AI
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.2 }}
            className="font-syne font-black text-[2.2rem] sm:text-6xl md:text-7xl leading-[1.05] mb-5"
            style={{ background: 'linear-gradient(135deg, #ffffff 0%, #3B82F6 130%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}
          >
            One scan. Your entire plan.
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.35 }}
            className="text-white/55 text-base sm:text-lg max-w-2xl mx-auto mb-8"
          >
            Turn body composition data into personalised workout guidance, nutrition, fitness
            assessments, goal feasibility insights and 24/7 AI assistance — in seconds. Built for
            gyms, trainers, sports academies and individuals.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.42 }}
            className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-12"
          >
            <Link
              href="/signup"
              className="px-7 py-3.5 rounded-full font-semibold text-black text-sm sm:text-base"
              style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)', boxShadow: '0 0 30px rgba(59,130,246,0.35)' }}
            >
              Get Started →
            </Link>
            <Link
              href="/gyms"
              className="px-7 py-3.5 rounded-full font-semibold text-white text-sm sm:text-base transition-colors"
              style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.15)' }}
            >
              Book a Live Demo
            </Link>
          </motion.div>

          <p className="text-white/30 text-xs uppercase tracking-widest mb-4">Choose your path</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-3xl mx-auto">
            {audienceList.map((a, i) => (
              <motion.div
                key={a.key}
                initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.45 + i * 0.1 }}
              >
                <Link
                  href={a.path}
                  className="group block text-left rounded-2xl p-6 h-full transition-all duration-300"
                  style={{ background: 'rgba(13,13,13,0.8)', border: '1px solid #1a1a1a' }}
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-syne font-black text-xl" style={{ color: a.accent }}>{a.label}</span>
                    <span className="text-white/30 group-hover:translate-x-1 transition-transform" style={{ color: a.accent }}>→</span>
                  </div>
                  <p className="text-white/55 text-sm">{taglines[a.key]}</p>
                </Link>
              </motion.div>
            ))}
          </div>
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

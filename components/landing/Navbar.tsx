'use client'

import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import Link from 'next/link'

export default function Navbar() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const handler = () => {
      const y = window.scrollY
      setVisible(y > 100)
    }
    window.addEventListener('scroll', handler, { passive: true })
    return () => window.removeEventListener('scroll', handler)
  }, [])

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <AnimatePresence>
      {visible && (
        <motion.nav
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className="fixed top-4 left-0 right-0 z-50 flex justify-center px-4"
        >
          <div
            className="flex items-center gap-3 sm:gap-6 px-4 sm:px-6 py-3 rounded-full border border-white/10"
            style={{
              background: 'rgba(0,0,0,0.7)',
              backdropFilter: 'blur(20px)',
              WebkitBackdropFilter: 'blur(20px)',
            }}
          >
            <Link href="/" className="font-syne font-black text-lg" style={{
              background: 'linear-gradient(135deg, #C9A84C, #E8C97A)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}>
              FitAI Pro
            </Link>

            <div className="hidden md:flex items-center gap-5">
              {[
                { label: 'Features', id: 'features' },
                { label: 'How it Works', id: 'how-it-works' },
                { label: 'For Gyms', id: 'for-gyms' },
              ].map(({ label, id }) => (
                <button
                  key={id}
                  onClick={() => scrollTo(id)}
                  className="text-sm text-white/60 hover:text-white transition-colors duration-200"
                >
                  {label}
                </button>
              ))}
            </div>

            <Link
              href="/login"
              className="text-sm text-white/70 hover:text-white transition-colors duration-200"
            >
              Login
            </Link>

            <a
              href={`https://wa.me/${process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '447700900000'}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold text-black transition-all duration-200"
              style={{
                background: 'linear-gradient(135deg, #C9A84C, #E8C97A)',
                boxShadow: '0 0 16px rgba(201,168,76,0.3)',
              }}
              onMouseEnter={e => (e.currentTarget.style.boxShadow = '0 0 30px rgba(201,168,76,0.6)')}
              onMouseLeave={e => (e.currentTarget.style.boxShadow = '0 0 16px rgba(201,168,76,0.3)')}
            >
              Book a Demo
            </a>
          </div>
        </motion.nav>
      )}
    </AnimatePresence>
  )
}

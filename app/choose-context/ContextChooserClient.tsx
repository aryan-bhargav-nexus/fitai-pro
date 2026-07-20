'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { motion, useReducedMotion } from 'framer-motion'
import type { ContextLabel } from '@/lib/identity/multiProduct'

// Vytal — Phase 6.6 Part 19. Human-readable labels only (Personal / a gym's
// real name / Personal Trainer) — never role/audience/gym_id literals.
export default function ContextChooserClient({ options }: { options: ContextLabel[] }) {
  const router = useRouter()
  const reduceMotion = useReducedMotion()
  const [loadingId, setLoadingId] = useState<string | null>(null)

  const choose = async (opt: ContextLabel) => {
    setLoadingId(opt.profileId)
    try {
      await fetch('/api/set-context', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileId: opt.profileId }),
      })
    } catch { /* non-fatal — routing proceeds either way */ }
    router.push(opt.route)
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12" style={{ background: '#050608' }}>
      <motion.div
        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-sm text-center"
      >
        <div
          className="font-syne font-black text-2xl mb-2"
          style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}
        >
          Vytal
        </div>
        <h1 className="font-syne font-black text-xl text-white mb-1">Welcome to Vytal</h1>
        <p className="text-white/40 text-sm mb-8">Where would you like to go?</p>

        <div className="space-y-3">
          {options.map(opt => (
            <button
              key={opt.profileId}
              type="button"
              onClick={() => choose(opt)}
              disabled={loadingId !== null}
              className="w-full flex items-center justify-between rounded-2xl px-5 py-4 text-left transition-all disabled:opacity-50"
              style={{ background: '#0d0d0d', border: '1px solid #1a1a1a' }}
            >
              <div>
                <div className="text-white font-semibold text-sm">{opt.label}</div>
                <div className="text-white/40 text-xs mt-0.5">{opt.sublabel}</div>
              </div>
              <span className="text-white/30 text-sm">{loadingId === opt.profileId ? '…' : '→'}</span>
            </button>
          ))}
        </div>
      </motion.div>
    </div>
  )
}

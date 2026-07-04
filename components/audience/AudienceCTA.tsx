'use client'

import { useState } from 'react'
import { motion, useInView } from 'framer-motion'
import { useRef } from 'react'
import type { Audience } from '@/lib/audiences'

export default function AudienceCTA({ audience }: { audience: Audience }) {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-80px' })
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<'idle' | 'loading' | 'done'>('idle')
  const [err, setErr] = useState('')

  const whatsapp = `https://wa.me/${process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '447700900000'}`

  const join = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr('')
    if (!email) { setErr('Please enter your email'); return }
    setStatus('loading')
    try {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, audience: audience.key }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Something went wrong')
      setStatus('done')
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Something went wrong')
      setStatus('idle')
    }
  }

  return (
    <section id="get-started" ref={ref} className="py-28 px-4">
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={inView ? { opacity: 1, y: 0 } : {}}
        transition={{ duration: 0.6 }}
        className="max-w-2xl mx-auto text-center rounded-3xl p-10 relative overflow-hidden"
        style={{ background: '#0b0b0b', border: '1px solid #1a1a1a' }}
      >
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ background: `radial-gradient(ellipse 70% 60% at 50% 0%, ${audience.accent}22 0%, transparent 70%)` }}
        />
        <div className="relative z-10">
          <h2 className="font-syne font-black text-3xl md:text-4xl text-white mb-3">{audience.pricing.headline}</h2>
          <p className="text-white/50 mb-8 max-w-lg mx-auto">{audience.pricing.detail}</p>

          {audience.ctaType === 'demo' ? (
            <a
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-8 py-4 rounded-full font-bold text-black text-base"
              style={{ background: `linear-gradient(135deg, ${audience.accent}, #22D3EE)`, boxShadow: `0 0 40px ${audience.accent}55` }}
            >
              {audience.ctaLabel} →
            </a>
          ) : status === 'done' ? (
            <div className="rounded-2xl p-6" style={{ background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.25)' }}>
              <div className="text-2xl mb-1">🎉</div>
              <div className="text-white font-semibold">You’re on the list!</div>
              <div className="text-white/50 text-sm mt-1">We’ll email {email} the moment early access opens.</div>
            </div>
          ) : (
            <form onSubmit={join} className="flex flex-col gap-3 max-w-md mx-auto">
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  placeholder="Your name (optional)"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  className="flex-1 px-4 py-3.5 rounded-xl text-white text-sm"
                  style={{ background: '#111', border: '1px solid #1a1a1a', outline: 'none' }}
                  onFocus={e => (e.target.style.borderColor = `${audience.accent}88`)}
                  onBlur={e => (e.target.style.borderColor = '#1a1a1a')}
                />
                <input
                  type="email"
                  required
                  placeholder="you@email.com"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  className="flex-1 px-4 py-3.5 rounded-xl text-white text-sm"
                  style={{ background: '#111', border: '1px solid #1a1a1a', outline: 'none' }}
                  onFocus={e => (e.target.style.borderColor = `${audience.accent}88`)}
                  onBlur={e => (e.target.style.borderColor = '#1a1a1a')}
                />
              </div>
              <button
                type="submit"
                disabled={status === 'loading'}
                className="px-8 py-4 rounded-xl font-bold text-black text-base"
                style={{ background: `linear-gradient(135deg, ${audience.accent}, #22D3EE)`, opacity: status === 'loading' ? 0.6 : 1 }}
              >
                {status === 'loading' ? 'Joining…' : audience.ctaLabel}
              </button>
              {err && <div className="text-red-400 text-sm">{err}</div>}
              <div className="text-white/25 text-xs">No spam. We’ll only email you about early access.</div>
            </form>
          )}

          {audience.key === 'individuals' && status !== 'done' && (
            <div className="mt-6 pt-6" style={{ borderTop: '1px solid #1a1a1a' }}>
              <p className="text-white/40 text-sm mb-3">Ready now? Create your account and get your plan for ₹249/month.</p>
              <a
                href="/signup"
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full font-bold text-black text-sm"
                style={{ background: `linear-gradient(135deg, ${audience.accent}, #22D3EE)`, boxShadow: `0 0 30px ${audience.accent}44` }}
              >
                Get started · ₹249/mo →
              </a>
            </div>
          )}
        </div>
      </motion.div>
    </section>
  )
}

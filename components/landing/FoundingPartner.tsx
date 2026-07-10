'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'

const inputCls =
  'w-full rounded-xl px-4 py-3 text-sm text-white placeholder-white/30 outline-none transition-colors focus:border-[#3B82F6]'
const inputStyle = { background: 'rgba(13,13,13,0.9)', border: '1px solid #1e1e1e' } as const

const perks = [
  'Priority onboarding and hands-on setup support',
  'Founding-partner pricing locked in as we grow',
  'Direct line to the founder for feedback and feature requests',
  'Early access to new capabilities before general release',
]

export default function FoundingPartner() {
  const [status, setStatus] = useState<'idle' | 'sending' | 'done' | 'error'>('idle')
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setStatus('sending')
    setError('')
    const fd = new FormData(e.currentTarget)
    const payload = Object.fromEntries(fd.entries())
    try {
      const res = await fetch('/api/founding-partner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error || 'Something went wrong. Please try again.')
        setStatus('error')
        return
      }
      setStatus('done')
    } catch {
      setError('Network error. Please try again.')
      setStatus('error')
    }
  }

  return (
    <section id="founding-partner" className="relative w-full py-24 px-5 bg-black">
      <div className="max-w-5xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.6 }}
          className="text-center mb-12"
        >
          <span
            className="inline-block px-4 py-1.5 rounded-full text-xs font-semibold uppercase tracking-widest mb-5"
            style={{ background: 'rgba(59,130,246,0.12)', border: '1px solid rgba(59,130,246,0.35)', color: '#22D3EE' }}
          >
            ✦ Founding Partners
          </span>
          <h2 className="font-syne font-black text-3xl sm:text-4xl md:text-5xl text-white mb-4">
            Become a Vytal Founding Partner
          </h2>
          <p className="text-white/55 text-base max-w-2xl mx-auto">
            We&rsquo;re partnering with a small group of forward-thinking gyms, trainers and academies to
            shape Vytal. Tell us about your business and we&rsquo;ll set up a live demo.
          </p>
        </motion.div>

        <div className="grid md:grid-cols-2 gap-8 items-start">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: '-80px' }}
            transition={{ duration: 0.6 }}
            className="rounded-2xl p-7"
            style={{ background: 'rgba(13,13,13,0.8)', border: '1px solid #1a1a1a' }}
          >
            <h3 className="text-white font-semibold text-lg mb-5">What founding partners get</h3>
            <ul className="space-y-4">
              {perks.map((p) => (
                <li key={p} className="flex items-start gap-3 text-white/70 text-sm">
                  <span className="mt-0.5 flex-shrink-0" style={{ color: '#22D3EE' }}>✓</span>
                  <span>{p}</span>
                </li>
              ))}
            </ul>
            <p className="text-white/30 text-xs mt-6 leading-relaxed">
              No obligation. We&rsquo;ll only reach out about your demo and getting you set up.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: '-80px' }}
            transition={{ duration: 0.6 }}
            className="rounded-2xl p-7"
            style={{ background: 'rgba(13,13,13,0.8)', border: '1px solid #1a1a1a' }}
          >
            {status === 'done' ? (
              <div className="flex flex-col items-center justify-center text-center py-10">
                <div
                  className="w-14 h-14 rounded-full flex items-center justify-center text-2xl mb-4"
                  style={{ background: 'rgba(34,211,238,0.12)', border: '1px solid rgba(34,211,238,0.35)', color: '#22D3EE' }}
                >
                  ✓
                </div>
                <h3 className="text-white font-semibold text-lg mb-2">Application received</h3>
                <p className="text-white/55 text-sm max-w-xs">
                  Thanks for applying. We&rsquo;ll be in touch shortly to arrange your demo.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input name="name" required placeholder="Your name *" className={inputCls} style={inputStyle} />
                  <input name="email" type="email" required placeholder="Email *" className={inputCls} style={inputStyle} />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input name="businessName" placeholder="Business name" className={inputCls} style={inputStyle} />
                  <select name="businessType" defaultValue="" className={inputCls} style={inputStyle}>
                    <option value="" disabled style={{ color: '#000' }}>Business type</option>
                    <option value="Gym" style={{ color: '#000' }}>Gym</option>
                    <option value="Personal Trainer" style={{ color: '#000' }}>Personal Trainer</option>
                    <option value="Sports Academy" style={{ color: '#000' }}>Sports Academy</option>
                    <option value="Individual" style={{ color: '#000' }}>Individual</option>
                    <option value="Other" style={{ color: '#000' }}>Other</option>
                  </select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input name="city" placeholder="City" className={inputCls} style={inputStyle} />
                  <input name="count" placeholder="Members / clients" className={inputCls} style={inputStyle} />
                </div>
                <input name="phone" placeholder="Phone (optional)" className={inputCls} style={inputStyle} />
                <textarea name="message" rows={3} placeholder="Anything you'd like us to know? (optional)" className={inputCls} style={inputStyle} />

                {status === 'error' && (
                  <p className="text-[#f87171] text-xs">{error}</p>
                )}

                <button
                  type="submit"
                  disabled={status === 'sending'}
                  className="w-full rounded-xl py-3.5 font-semibold text-black text-sm transition-opacity disabled:opacity-60"
                  style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)', boxShadow: '0 0 30px rgba(59,130,246,0.3)' }}
                >
                  {status === 'sending' ? 'Sending…' : 'Apply to Become a Founding Partner'}
                </button>
                <p className="text-white/25 text-[11px] text-center">
                  By submitting, you agree to be contacted about your Vytal demo.
                </p>
              </form>
            )}
          </motion.div>
        </div>
      </div>
    </section>
  )
}

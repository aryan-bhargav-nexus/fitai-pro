'use client'

import { useState, useRef } from 'react'
import { motion, useInView } from 'framer-motion'
import type { Audience } from '@/lib/audiences'
import { paymentsEnabledFor, isDemoAudience, whatsappDemoHref, type PlanAudience } from '@/lib/billing/plans'

const BILLING_AUD: Record<string, PlanAudience> = {
  gyms: 'gym', trainers: 'trainer', academies: 'academy', individuals: 'individual',
}

export default function AudienceCTA({ audience }: { audience: Audience }) {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-80px' })
  const accent = audience.accent
  const billingAud = BILLING_AUD[audience.key]
  const paid = paymentsEnabledFor(billingAud)
  const demo = isDemoAudience(billingAud)

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<'idle' | 'loading' | 'done'>('idle')
  const [err, setErr] = useState('')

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

  const scrollToPricing = () => document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' })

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
          style={{ background: `radial-gradient(ellipse 70% 60% at 50% 0%, ${accent}22 0%, transparent 70%)` }}
        />
        <div className="relative z-10">
          {paid ? (
            <>
              <h2 className="font-syne font-black text-3xl md:text-4xl text-white mb-3">Ready to get started?</h2>
              <p className="text-white/50 mb-8 max-w-lg mx-auto">
                Create your account and get your personalised plan in under a minute.
              </p>
              <button
                onClick={scrollToPricing}
                className="inline-flex items-center gap-2 px-8 py-4 rounded-full font-bold text-black text-base"
                style={{ background: `linear-gradient(135deg, ${accent}, #22D3EE)`, boxShadow: `0 0 40px ${accent}55` }}
              >
                Choose your plan →
              </button>
              {BILLING_AUD[audience.key] === 'individual' && (
                <div className="mt-4">
                  <a href="/try" className="text-white/50 hover:text-white text-sm underline underline-offset-4">
                    Or try your first scan free →
                  </a>
                </div>
              )}
            </>
          ) : demo ? (
            <>
              <h2 className="font-syne font-black text-3xl md:text-4xl text-white mb-3">See it on your gym floor</h2>
              <p className="text-white/50 mb-8 max-w-lg mx-auto">
                Book a live demo and watch Vytal turn a single InBody scan into a full member plan in under a minute.
              </p>
              <a
                href={whatsappDemoHref()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-8 py-4 rounded-full font-bold text-black text-base"
                style={{ background: `linear-gradient(135deg, ${accent}, #22D3EE)`, boxShadow: `0 0 40px ${accent}55` }}
              >
                Book a Demo →
              </a>
            </>
          ) : (
            <>
              <h2 className="font-syne font-black text-3xl md:text-4xl text-white mb-3">Join the waitlist</h2>
              <p className="text-white/50 mb-8 max-w-lg mx-auto">
                We’re onboarding early users now. Drop your email and we’ll reach out the moment your spot opens.
              </p>

              {status === 'done' ? (
                <div className="rounded-2xl p-6" style={{ background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.25)' }}>
                  <div className="text-2xl mb-1">🎉</div>
                  <div className="text-white font-semibold">You’re on the list!</div>
                  <div className="text-white/50 text-sm mt-1">We’ll email {email} as soon as we’re ready for you.</div>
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
                      onFocus={e => (e.target.style.borderColor = `${accent}88`)}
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
                      onFocus={e => (e.target.style.borderColor = `${accent}88`)}
                      onBlur={e => (e.target.style.borderColor = '#1a1a1a')}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={status === 'loading'}
                    className="px-8 py-4 rounded-xl font-bold text-black text-base"
                    style={{ background: `linear-gradient(135deg, ${accent}, #22D3EE)`, opacity: status === 'loading' ? 0.6 : 1 }}
                  >
                    {status === 'loading' ? 'Joining…' : 'Join Waitlist'}
                  </button>
                  {err && <div className="text-red-400 text-sm">{err}</div>}
                  <div className="text-white/25 text-xs">No spam. We’ll only email you about early access.</div>
                </form>
              )}
            </>
          )}
        </div>
      </motion.div>
    </section>
  )
}

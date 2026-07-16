'use client'

import { useState, type FormEvent } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { INDIVIDUAL_COLORS, glassCard } from './palette'

// Fields mirror app/api/individual-waitlist/route.ts exactly (firstName,
// lastName, email, fitnessGoal, country, marketingConsent required;
// currentGym optional) — client validation mirrors the server route's own
// rules so a user never sees a client-side pass that the server rejects.

const FITNESS_GOALS = [
  'Lose Fat',
  'Build Muscle',
  'Improve Strength',
  'General Fitness',
  'Sport Performance',
  'Recovery & Mobility',
]

interface FormState {
  firstName: string
  lastName: string
  email: string
  fitnessGoal: string
  currentGym: string
  country: string
  marketingConsent: boolean
  website: string // honeypot — never rendered visibly, never filled by a real visitor
}

const INITIAL_STATE: FormState = {
  firstName: '', lastName: '', email: '', fitnessGoal: '', currentGym: '', country: '', marketingConsent: false, website: '',
}

const inputStyle = { background: '#0a0f16', border: '1px solid rgba(255,255,255,0.08)', color: '#fff' }
const inputClass = 'w-full rounded-xl px-4 py-3 text-base md:text-sm text-white placeholder:text-white/25 outline-none transition-colors'
const focusStyle = 'focus:border-[#3B82F6]'
const labelClass = 'block text-white/50 text-xs font-medium mb-1.5'

export default function IndividualWaitlistForm() {
  const reduceMotion = useReducedMotion()
  const [form, setForm] = useState<FormState>(INITIAL_STATE)
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle')
  const [error, setError] = useState<string | null>(null)

  const update = (field: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm(prev => ({ ...prev, [field]: e.target.value }))

  const clientError = (): string | null => {
    if (!form.firstName.trim()) return 'Please enter your first name.'
    if (!form.lastName.trim()) return 'Please enter your last name.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return 'Please enter a valid email address.'
    if (!form.fitnessGoal) return 'Please select your fitness goal.'
    if (!form.country.trim()) return 'Please enter your country.'
    if (!form.marketingConsent) return 'Please agree to receive updates to join the waitlist.'
    return null
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (status === 'submitting') return // double-submit guard

    const validationError = clientError()
    if (validationError) {
      setStatus('error')
      setError(validationError)
      return
    }

    setStatus('submitting')
    setError(null)
    try {
      const res = await fetch('/api/individual-waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.')
      setStatus('success')
    } catch (err) {
      setStatus('error')
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
    }
  }

  if (status === 'success') {
    return (
      <motion.div
        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5 }}
        className="rounded-3xl p-10 sm:p-14 text-center"
        style={{ ...glassCard, border: '1px solid rgba(16,185,129,0.3)' }}
        role="status"
      >
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.5 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.1, type: 'spring', stiffness: 200 }}
          className="w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-6"
          style={{ background: INDIVIDUAL_COLORS.gradient }}
        >
          <svg width="22" height="22" viewBox="0 0 20 20" fill="none"><path d="M4 10l4 4 8-8" stroke="#000" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </motion.div>
        <h3 className="font-syne font-black text-2xl sm:text-3xl text-white mb-3">You&rsquo;re on the list.</h3>
        <p className="text-white/50 text-sm sm:text-base leading-relaxed max-w-sm mx-auto">
          Thank you. We&rsquo;ll share updates as Vytal Individual evolves.
        </p>
      </motion.div>
    )
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="rounded-3xl p-6 sm:p-10" style={glassCard}>
      {/* Honeypot — visually and structurally hidden, never reachable by keyboard or screen reader */}
      <input
        type="text"
        name="website"
        value={form.website}
        onChange={update('website')}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="absolute -left-[9999px] w-px h-px opacity-0"
      />

      <div className="grid sm:grid-cols-2 gap-4 mb-4">
        <div>
          <label htmlFor="iw-first-name" className={labelClass}>First name *</label>
          <input id="iw-first-name" type="text" autoComplete="given-name" required value={form.firstName} onChange={update('firstName')} className={`${inputClass} ${focusStyle}`} style={inputStyle} />
        </div>
        <div>
          <label htmlFor="iw-last-name" className={labelClass}>Last name *</label>
          <input id="iw-last-name" type="text" autoComplete="family-name" required value={form.lastName} onChange={update('lastName')} className={`${inputClass} ${focusStyle}`} style={inputStyle} />
        </div>
      </div>

      <div className="mb-4">
        <label htmlFor="iw-email" className={labelClass}>Email *</label>
        <input id="iw-email" type="email" inputMode="email" autoComplete="email" required value={form.email} onChange={update('email')} className={`${inputClass} ${focusStyle}`} style={inputStyle} />
      </div>

      <div className="grid sm:grid-cols-2 gap-4 mb-4">
        <div>
          <label htmlFor="iw-goal" className={labelClass}>Fitness goal *</label>
          <select id="iw-goal" required value={form.fitnessGoal} onChange={update('fitnessGoal')} className={`${inputClass} ${focusStyle}`} style={inputStyle}>
            <option value="" disabled>Select a goal</option>
            {FITNESS_GOALS.map(o => <option key={o} value={o}>{o}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="iw-country" className={labelClass}>Country *</label>
          <input id="iw-country" type="text" autoComplete="country-name" required value={form.country} onChange={update('country')} className={`${inputClass} ${focusStyle}`} style={inputStyle} />
        </div>
      </div>

      <div className="mb-5">
        <label htmlFor="iw-gym" className={labelClass}>Current gym (optional)</label>
        <input id="iw-gym" type="text" value={form.currentGym} onChange={update('currentGym')} className={`${inputClass} ${focusStyle}`} style={inputStyle} />
      </div>

      <label className="flex items-start gap-2.5 mb-6 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={form.marketingConsent}
          onChange={e => setForm(prev => ({ ...prev, marketingConsent: e.target.checked }))}
          className="mt-0.5 w-4 h-4 shrink-0 rounded"
          style={{ accentColor: INDIVIDUAL_COLORS.emerald }}
        />
        <span className="text-white/45 text-xs leading-relaxed">
          I agree to receive updates about Vytal Individual. *
        </span>
      </label>

      <AnimatePresence>
        {status === 'error' && error && (
          <motion.p
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            role="alert"
            className="text-sm mb-4 px-3.5 py-2.5 rounded-lg"
            style={{ background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.3)', color: '#f87171' }}
          >
            {error}
          </motion.p>
        )}
      </AnimatePresence>

      <button
        type="submit"
        disabled={status === 'submitting'}
        className="w-full px-8 py-3.5 rounded-full font-semibold text-black text-sm text-center transition-opacity hover:opacity-90 disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        style={{ background: INDIVIDUAL_COLORS.gradient }}
      >
        {status === 'submitting' ? 'Joining…' : 'Join the Waitlist'}
      </button>

      <p className="text-white/25 text-[11px] leading-relaxed mt-4 text-center">
        No login. No pricing. No release date — just a place in line. See our{' '}
        <a href="/privacy" className="underline hover:text-white/40">Privacy Policy</a>.
      </p>
    </form>
  )
}

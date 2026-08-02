'use client'

import { useState, type FormEvent } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'

// Website Phase 9 — the Book a Demo qualification form. Fields match
// lib/resend.ts's sendDemoRequestEmail() exactly (name, email, gymName,
// memberCount required; role/phone/currentSoftware/message optional) —
// the field set was NOT invented here, it was already scaffolded in the
// codebase and simply never had a form built for it. Member count uses a
// small set of geography-agnostic ranges (no currency or region
// assumption) rather than a free-text number, per the international-sales
// requirement (Part 11). Client validation mirrors the server route's own
// rules exactly (required fields + email format) so a user never sees a
// client-side pass that the server then rejects.

const MEMBER_COUNT_OPTIONS = ['1–50', '51–150', '151–400', '400+']
const ROLE_OPTIONS = ['Gym Owner', 'Trainer', 'Manager', 'Other']

interface FormState {
  name: string
  email: string
  gymName: string
  memberCount: string
  role: string
  phone: string
  currentSoftware: string
  message: string
  website: string // honeypot — never rendered visibly, never filled by a real visitor
}

const INITIAL_STATE: FormState = {
  name: '', email: '', gymName: '', memberCount: '', role: '', phone: '', currentSoftware: '', message: '', website: '',
}

const inputStyle = { background: '#0a0a0a', border: '1px solid #1a1a1a', color: '#fff' }
// text-base (16px) on mobile so iOS Safari never auto-zooms on focus;
// md:text-sm restores the original, slightly smaller desktop size.
const inputClass = 'w-full rounded-xl px-4 py-3 text-base md:text-sm text-white placeholder:text-white/25 outline-none focus:border-[#3B82F6] focus-visible:ring-2 focus-visible:ring-[#3B82F6] transition-colors'
const labelClass = 'block text-white/50 text-xs font-medium mb-1.5'

export default function BookDemoForm() {
  const reduceMotion = useReducedMotion()
  const [form, setForm] = useState<FormState>(INITIAL_STATE)
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle')
  const [error, setError] = useState<string | null>(null)

  const update = (field: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm(prev => ({ ...prev, [field]: e.target.value }))

  const clientError = (): string | null => {
    if (!form.name.trim()) return 'Please enter your name.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return 'Please enter a valid work email.'
    if (!form.gymName.trim()) return 'Please enter your gym name.'
    if (!form.memberCount) return 'Please select an approximate member count.'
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
      const res = await fetch('/api/book-demo', {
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
        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="rounded-2xl p-8 text-center"
        style={{ background: '#111', border: '1px solid rgba(59,130,246,0.25)' }}
        role="status"
      >
        <div className="w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4" style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)' }}>
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M4 10l4 4 8-8" stroke="#000" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </div>
        <h3 className="font-syne font-black text-2xl text-white mb-2">You&rsquo;re on the list.</h3>
        <p className="text-white/50 text-sm leading-relaxed max-w-sm mx-auto">
          We&rsquo;ve received your details and will reach out shortly to schedule a time.
        </p>
      </motion.div>
    )
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="rounded-2xl p-6 sm:p-8" style={{ background: '#111', border: '1px solid #1a1a1a' }}>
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
          <label htmlFor="bd-name" className={labelClass}>Full name *</label>
          <input id="bd-name" type="text" autoComplete="name" required value={form.name} onChange={update('name')} className={inputClass} style={inputStyle} />
        </div>
        <div>
          <label htmlFor="bd-email" className={labelClass}>Work email *</label>
          <input id="bd-email" type="email" inputMode="email" autoComplete="email" required value={form.email} onChange={update('email')} className={inputClass} style={inputStyle} />
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-4 mb-4">
        <div>
          <label htmlFor="bd-gym" className={labelClass}>Gym name *</label>
          <input id="bd-gym" type="text" autoComplete="organization" required value={form.gymName} onChange={update('gymName')} className={inputClass} style={inputStyle} />
        </div>
        <div>
          <label htmlFor="bd-count" className={labelClass}>Approx. member count *</label>
          <select id="bd-count" required value={form.memberCount} onChange={update('memberCount')} className={inputClass} style={inputStyle}>
            <option value="" disabled>Select a range</option>
            {MEMBER_COUNT_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
          </select>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-4 mb-4">
        <div>
          <label htmlFor="bd-role" className={labelClass}>Your role</label>
          <select id="bd-role" value={form.role} onChange={update('role')} className={inputClass} style={inputStyle}>
            <option value="">Select (optional)</option>
            {ROLE_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="bd-phone" className={labelClass}>Phone / WhatsApp</label>
          <input id="bd-phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="With country code" value={form.phone} onChange={update('phone')} className={inputClass} style={inputStyle} />
        </div>
      </div>

      <div className="mb-4">
        <label htmlFor="bd-software" className={labelClass}>Current gym software (if any)</label>
        <input id="bd-software" type="text" value={form.currentSoftware} onChange={update('currentSoftware')} className={inputClass} style={inputStyle} />
      </div>

      <div className="mb-5">
        <label htmlFor="bd-message" className={labelClass}>What would you like help with? (optional)</label>
        <textarea id="bd-message" rows={3} value={form.message} onChange={update('message')} className={`${inputClass} resize-none`} style={inputStyle} />
      </div>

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
        className="w-full sm:w-auto px-8 py-3.5 rounded-full font-semibold text-black text-sm text-center transition-opacity hover:opacity-90 disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)' }}
      >
        {status === 'submitting' ? 'Submitting…' : 'Request Demo'}
      </button>

      <p className="text-white/35 text-xs leading-relaxed mt-3">
        We&rsquo;ll reach out shortly to schedule a time — no commitment either way.
      </p>

      <p className="text-white/25 text-[11px] leading-relaxed mt-3">
        By submitting, you agree that Vytal may contact you about your demo request. See our{' '}
        <a href="/privacy" className="underline hover:text-white/40">Privacy Policy</a>.
      </p>
    </form>
  )
}

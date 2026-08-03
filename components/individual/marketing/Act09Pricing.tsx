'use client'

import Link from 'next/link'
import { motion, useReducedMotion } from 'framer-motion'
import { INDIVIDUAL_COLORS, glassCard } from '../palette'
import { INDIVIDUAL_TIER_STORAGE_KEY } from '@/lib/individual/tierSelection'
import { INDIVIDUAL_BONUS_ACCESS_DAYS, INDIVIDUAL_FIRST_RENEWAL_DAYS } from '@/lib/billing/plans'

interface Tier {
  key: string
  name: string
  price: number
  regens: number
  bca: number
  highlight?: boolean
  blurb: string
}

const TIERS: Tier[] = [
  { key: 'individual_solo', name: 'Starter', price: 399, regens: 0, bca: 2, blurb: 'Your first plan, done properly.' },
  { key: 'individual_pro', name: 'Pro', price: 699, regens: 3, bca: 2, highlight: true, blurb: 'Room to adapt as you progress.' },
  { key: 'individual_elite', name: 'Elite', price: 999, regens: 6, bca: 4, blurb: 'Full flexibility, most frequent scans.' },
]

// Act 9 — Plans/Pricing. Pricing here is informational, and every CTA
// routes to signup, not a checkout widget on this public page (paying
// happens inside the app, at /upgrade, already wired to Razorpay). Each
// tier now carries its own CTA (launch-phase "PRICING CARD CTA" —
// distinct per-tier buttons, never a single generic one) and remembers the
// chosen tier (sessionStorage, UI convenience only) so /upgrade can
// pre-select it later — the server independently re-resolves tier/price
// from lib/billing/plans.ts on every checkout call regardless.
//
// Phase 2 Part 14/15 — pay-first launch copy. The old "free preview to
// explore before choosing a plan" framing implied product access before
// payment, which is no longer true (account creation stays free — Part
// "AUTH CASE" — but the app itself now requires verified payment). Replaced
// with an honest explanation of the actual mechanism: pay today, 10 bonus
// days on top of the normal 30-day cycle, first renewal at Day 40 — never
// described as a "free trial."
export default function Act09Pricing() {
  const reduceMotion = useReducedMotion()

  const chooseTier = (key: string) => {
    try { window.sessionStorage.setItem(INDIVIDUAL_TIER_STORAGE_KEY, key) } catch {}
  }

  return (
    <section className="w-full py-24 sm:py-32 px-4 sm:px-6" id="pricing">
      <div className="max-w-4xl mx-auto">
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.5 }}
          className="text-center mb-14"
        >
          <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: INDIVIDUAL_COLORS.emerald }}>
            Plans
          </div>
          <h2 className="font-syne font-black text-3xl sm:text-4xl text-white mb-4">
            Simple, transparent monthly pricing.
          </h2>
          <p className="text-white/45 text-sm max-w-md mx-auto leading-relaxed">
            Pay today and your access starts immediately. Your first month includes{' '}
            {INDIVIDUAL_BONUS_ACCESS_DAYS} bonus days — your next payment isn&rsquo;t until day{' '}
            {INDIVIDUAL_FIRST_RENEWAL_DAYS}, then billed monthly.
          </p>
        </motion.div>

        <div className="grid sm:grid-cols-3 gap-5">
          {TIERS.map((t, i) => (
            <motion.div
              key={t.name}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.5, delay: reduceMotion ? 0 : i * 0.08 }}
              className="rounded-3xl p-7 relative"
              style={t.highlight ? { ...glassCard, border: `1px solid ${INDIVIDUAL_COLORS.blue}55` } : glassCard}
            >
              {t.highlight && (
                <div
                  className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest text-black"
                  style={{ background: INDIVIDUAL_COLORS.blue }}
                >
                  Most popular
                </div>
              )}
              <h3 className="font-syne font-bold text-lg text-white mb-1">{t.name}</h3>
              <div className="text-white text-3xl font-syne font-black mb-1">
                ₹{t.price}<span className="text-white/35 text-sm font-normal">/mo</span>
              </div>
              <p className="text-white/40 text-xs mb-5">{t.blurb}</p>
              <ul className="space-y-2 text-xs text-white/60 mb-4">
                <li>{t.regens === 0 ? 'Initial plan, no monthly regenerations' : `${t.regens} plan regeneration${t.regens === 1 ? '' : 's'} / month`}</li>
                <li>{t.bca} body composition scan{t.bca === 1 ? '' : 's'} / month</li>
                <li>Full VYRA access, all confirmed plan edits</li>
              </ul>
              <p className="text-white/30 text-[11px] mb-5 leading-relaxed">
                Pay ₹{t.price} today · {INDIVIDUAL_BONUS_ACCESS_DAYS} bonus days on your first month · next payment in {INDIVIDUAL_FIRST_RENEWAL_DAYS} days, then monthly
              </p>
              <Link
                href={`/individual/signup?tier=${t.key}`}
                onClick={() => chooseTier(t.key)}
                className="block w-full text-center px-5 py-3 rounded-xl font-semibold text-sm transition-opacity hover:opacity-90"
                style={t.highlight ? { background: INDIVIDUAL_COLORS.blue, color: '#000' } : { background: 'transparent', border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}`, color: 'rgb(var(--color-fg))' }}
              >
                Choose {t.name}
              </Link>
            </motion.div>
          ))}
        </div>

        <p className="text-white/25 text-[11px] text-center mt-8 max-w-md mx-auto leading-relaxed">
          Pricing shown reflects our current published plan structure and is confirmed at checkout inside the app.
        </p>

        <div className="text-center mt-6">
          <Link
            href="/individual/signup"
            className="text-white/40 hover:text-white/70 text-sm transition-colors"
          >
            Not sure yet? Create your account now, choose your plan when you&rsquo;re ready →
          </Link>
        </div>
      </div>
    </section>
  )
}

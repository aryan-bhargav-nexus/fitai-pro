'use client'

import Link from 'next/link'
import { motion, useReducedMotion } from 'framer-motion'

interface GatewayPanelProps {
  href: string
  title: string
  line: string
  cta: string
  accent: string
  accentSoft: string
  /** Seam between the two panels: top border on mobile (stacked), left border on desktop (side-by-side). */
  seam?: boolean
  delay?: number
}

// A panel is not a card with a button inside it — the entire panel IS the
// destination. Full height, majority-of-viewport, one click anywhere in its
// half. Modelled on "choose your path" patterns (Netflix profile picker,
// Stripe business/developer split) rather than a marketing-page feature card.
export default function GatewayPanel({ href, title, line, cta, accent, accentSoft, seam, delay = 0 }: GatewayPanelProps) {
  const reduceMotion = useReducedMotion()

  return (
    <motion.div
      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay }}
      className="h-full"
    >
      <Link
        href={href}
        className={`group relative flex items-center justify-center min-h-[46vh] sm:min-h-0 h-full w-full px-8 py-16 sm:py-0 overflow-hidden focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-6px] focus-visible:outline-white ${seam ? 'border-t sm:border-t-0 sm:border-l' : ''}`}
        style={{ borderColor: 'rgba(255,255,255,0.06)' }}
      >
        <div
          className="absolute inset-0 transition-opacity duration-500"
          style={{ background: `radial-gradient(ellipse 90% 65% at 50% 55%, ${accentSoft} 0%, transparent 70%)`, opacity: 0.55 }}
        />
        <div
          className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
          style={{ background: `radial-gradient(ellipse 90% 65% at 50% 50%, ${accentSoft} 0%, transparent 62%)` }}
        />

        <motion.div
          className="relative z-10 flex flex-col items-center text-center max-w-sm"
          whileHover={reduceMotion ? undefined : { y: -6 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
        >
          <h2 className="font-syne font-black text-3xl sm:text-4xl md:text-5xl text-white mb-4 leading-[1.08]">
            {title}
          </h2>
          <p className="text-white/50 text-sm sm:text-base leading-relaxed mb-9">
            {line}
          </p>
          <div className="inline-flex items-center gap-2 text-sm font-semibold" style={{ color: accent }}>
            {cta}
            <span className="transition-transform duration-300 group-hover:translate-x-1.5">→</span>
          </div>
        </motion.div>
      </Link>
    </motion.div>
  )
}

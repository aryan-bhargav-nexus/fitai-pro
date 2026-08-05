'use client'

import Link from 'next/link'
import { motion, useReducedMotion } from 'framer-motion'

interface GatewayPanelProps {
  href: string
  title: string
  line: string
  cta: string
  /** Seam between the two panels: top border on mobile (stacked), left border on desktop (side-by-side). */
  seam?: boolean
  delay?: number
}

// A panel is not a card with a button inside it — the entire panel IS the
// destination. Full height, majority-of-viewport, one click anywhere in its
// half. Modelled on "choose your path" patterns (Netflix profile picker,
// Stripe business/developer split) rather than a marketing-page feature card.
//
// Vytal V2 blue-audit: the two panels used to differentiate themselves with
// colour (a blue glow, a green glow) — decorative branding hue, and green
// specifically collided with the "green means success only" rule. Both
// panels are now strictly monochrome; they differentiate through copy and
// weight (width, order) only, and the hover state lifts via a flat white
// wash + content translate instead of a radial glow.
export default function GatewayPanel({ href, title, line, cta, seam, delay = 0 }: GatewayPanelProps) {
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
        className={`group relative flex items-center justify-center min-h-[46vh] sm:min-h-0 h-full w-full px-8 py-16 sm:py-0 overflow-hidden transition-colors duration-500 hover:bg-white/[0.03] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-6px] focus-visible:outline-white border-border ${seam ? 'border-t sm:border-t-0 sm:border-l' : ''}`}
      >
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
          <div className="inline-flex items-center gap-2 text-sm font-semibold text-white/70 group-hover:text-white transition-colors">
            {cta}
            <span className="transition-transform duration-300 group-hover:translate-x-1.5">→</span>
          </div>
        </motion.div>
      </Link>
    </motion.div>
  )
}

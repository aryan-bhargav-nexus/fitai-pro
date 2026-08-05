'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { Aperture, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

interface PhotographyBlockProps {
  /** Editorial caption, bottom-left overlay — e.g. "Strength floor — 6am". Optional. */
  caption?: string
  /** e.g. '4 / 5', '16 / 9', '1 / 1'. Defaults to a tall editorial 4/5 frame. */
  aspect?: string
  icon?: LucideIcon
  className?: string
  /** Escape hatch for when a real photograph exists — pass a Next Image / <img> as children and the frame chrome (border, caption, reveal) still applies. */
  children?: ReactNode
}

// Website Phase 2 (Marketing) — the shared photography container the brand
// kit calls for even though no photography assets exist yet. Every hero /
// editorial slot that should eventually hold a real black-and-white
// photograph renders through this component, so dropping in a real <Image>
// later is a one-line swap (pass it as `children`) rather than a layout
// rebuild. Until then it renders an intentional, premium placeholder frame
// — never a broken-image look, never a "coming soon" apology: a fine
// monochrome hatch texture + a centred aperture mark + an editorial
// caption, exactly the compositional weight a real photograph would carry.
export default function PhotographyBlock({ caption, aspect = '4 / 5', icon: Icon = Aperture, className = '', children }: PhotographyBlockProps) {
  const reduceMotion = useReducedMotion()

  return (
    <motion.div
      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 0.7, ease: 'easeOut' }}
      className={`relative w-full overflow-hidden rounded-2xl border border-border bg-surface ${className}`}
      style={{ aspectRatio: aspect }}
    >
      {children ?? (
        <div
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center"
          style={{
            backgroundImage: 'repeating-linear-gradient(135deg, rgba(255,255,255,0.025) 0px, rgba(255,255,255,0.025) 1px, transparent 1px, transparent 14px)',
          }}
        >
          <Icon size={28} strokeWidth={1.25} className="text-white/15" />
        </div>
      )}

      {caption && (
        <div className="absolute bottom-0 left-0 right-0 px-4 py-3 flex items-end" style={{ background: 'linear-gradient(180deg, transparent, rgba(0,0,0,0.55))' }}>
          <span className="text-[11px] uppercase tracking-widest text-white/50">{caption}</span>
        </div>
      )}
    </motion.div>
  )
}

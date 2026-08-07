'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { Aperture, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

interface PhotographyBlockProps {
  /** Editorial caption, bottom-left overlay — e.g. "Strength floor". Optional. */
  caption?: string
  /** e.g. '4 / 5', '16 / 9', '1 / 1'. Defaults to a tall editorial 4/5 frame. */
  aspect?: string
  icon?: LucideIcon
  className?: string
  /** Escape hatch for when a real photograph exists — pass a Next Image / <img> as children and the frame chrome (border, caption, reveal) still applies. */
  children?: ReactNode
}

// Fine SVG grain, inlined once as a data URI — the one texture element that
// keeps the placeholder from reading as a flat colour swatch. Monochrome
// only (feColorMatrix desaturates it), extremely low opacity.
const GRAIN_DATA_URI =
  "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E"

// Website Phase — Visual Convergence pass: the placeholder used to be a
// flat hatch-textured swatch with a small centred icon, which read as "no
// image yet" rather than as a photograph. Real editorial fashion/product
// photography is built from a small, repeatable recipe — directional
// studio light (one bright corner, falling into near-black), grain, a
// vignette, and an off-centre subject (rule-of-thirds, not dead centre) —
// so this placeholder reproduces exactly that recipe with layered CSS
// instead of an actual photograph. It is still strictly monochrome (no
// brand-colour gradients — this is simulated studio lighting, not
// decoration) and the caption treatment matches the final editorial
// caption style a real photograph would carry, so dropping a real <Image>
// in as `children` later needs zero layout changes.
export default function PhotographyBlock({ caption, aspect = '4 / 5', icon: Icon = Aperture, className = '', children }: PhotographyBlockProps) {
  const reduceMotion = useReducedMotion()

  return (
    <motion.div
      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 0.7, ease: 'easeOut' }}
      className={`relative w-full overflow-hidden rounded-2xl border border-border bg-black ${className}`}
      style={{ aspectRatio: aspect }}
    >
      {children ?? (
        <>
          {/* Directional studio light — bright top-left corner falling to
              near-black, the base every moody editorial frame in the
              reference shares. */}
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{ background: 'radial-gradient(140% 100% at 12% 8%, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0.03) 28%, rgba(0,0,0,0.4) 62%, #000 100%)' }}
          />
          {/* Grain */}
          <div aria-hidden="true" className="absolute inset-0 opacity-[0.05] mix-blend-overlay" style={{ backgroundImage: `url("${GRAIN_DATA_URI}")` }} />
          {/* Off-centre subject mark, rule-of-thirds placement, not dead centre */}
          <div aria-hidden="true" className="absolute bottom-[18%] right-[14%]">
            <Icon size={34} strokeWidth={1} className="text-white/[0.14]" />
          </div>
          {/* Edge vignette for depth */}
          <div aria-hidden="true" className="absolute inset-0" style={{ boxShadow: 'inset 0 0 90px 20px rgba(0,0,0,0.55)' }} />
        </>
      )}

      {caption && (
        <div className="absolute bottom-0 left-0 right-0 px-5 py-4 flex items-end" style={{ background: 'linear-gradient(180deg, transparent, rgba(0,0,0,0.7))' }}>
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/70">{caption}</span>
        </div>
      )}
    </motion.div>
  )
}

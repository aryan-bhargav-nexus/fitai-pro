import Link from 'next/link'
import { BOOK_DEMO_HREF } from '../navigation/HomeNav'

// Restrained inline conversion prompt placed at moments of maximum buyer
// intent (after Trainer Positioning, Trainer Intelligence, Gym Owner). Not a
// giant CTA band — one line + one button, on the section's own atmosphere.
//
// Background continuity fix: a flat opaque `#000` fill read as a hard cut
// between the evolving CinematicScene hues on either side of it. Dropped
// the opaque fill (falls through to `<main>`'s own near-black `#000`,
// matching the near-black tones CinematicScene already fades toward at
// each scene's edges) and layered a translucent radial glow reusing the
// same blue/cyan brand gradient already on the CTA button, so the band
// reads as a continuation of the atmosphere rather than an interruption.
export default function ContextualCTA({ label, cta = 'Book a Demo' }: { label: string; cta?: string }) {
  return (
    <section className="relative isolate w-full px-4 sm:px-6 py-14 md:py-20 overflow-hidden">
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{ background: 'radial-gradient(ellipse 70% 100% at 50% 50%, rgba(59,130,246,0.07), transparent 70%)' }}
      />
      <div className="relative max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-center gap-x-6 gap-y-4 text-center sm:text-left">
        <p className="text-white/70 text-base sm:text-lg">{label}</p>
        <Link
          href={BOOK_DEMO_HREF}
          className="shrink-0 px-6 py-3 rounded-full text-sm font-semibold text-black transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
          style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)' }}
        >
          {cta} →
        </Link>
      </div>
    </section>
  )
}

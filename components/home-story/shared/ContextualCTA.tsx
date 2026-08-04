import Link from 'next/link'
import { BOOK_DEMO_HREF } from '../navigation/HomeNav'

// Restrained inline conversion prompt placed at moments of maximum buyer
// intent (after Trainer Positioning, Trainer Intelligence, Gym Owner). Not a
// giant CTA band — one line + one button, on the section's own atmosphere.
// Flat matte background (no decorative radial glow, no gradient button) per
// the brand-kit brief: "no bright gradients, no decorative blue glows."
export default function ContextualCTA({ label, cta = 'Book a Demo' }: { label: string; cta?: string }) {
  return (
    <section className="relative isolate w-full px-4 sm:px-6 py-14 md:py-20 border-t border-border">
      <div className="relative max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-center gap-x-6 gap-y-4 text-center sm:text-left">
        <p className="text-white/70 text-base sm:text-lg">{label}</p>
        <Link
          href={BOOK_DEMO_HREF}
          className="shrink-0 px-6 py-3 rounded-full text-sm font-semibold text-black bg-white transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        >
          {cta} →
        </Link>
      </div>
    </section>
  )
}

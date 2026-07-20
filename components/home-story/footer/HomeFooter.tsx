import Link from 'next/link'
import Wordmark from '../shared/Wordmark'
import { BOOK_DEMO_HREF } from '../navigation/HomeNav'
import StoryAtmosphere from '../shared/StoryAtmosphere'

// Restrained footer foundation (Part 16) — not a multi-column enterprise
// footer. Reuses the existing production disclaimer language (near-verbatim
// from components/landing/Footer.tsx) rather than inventing new legal copy.
// `relative` added (Final Visual Atmosphere Pass) so StoryAtmosphere's
// `position: absolute` layer is correctly contained within the footer's own
// box rather than an ancestor's.
export default function HomeFooter() {
  return (
    <footer style={{ borderTop: '1px solid #1a1a1a', background: '#000' }} className="relative isolate py-14 px-4 sm:px-6">
      <StoryAtmosphere act={6} />
      <div className="max-w-6xl mx-auto flex flex-col gap-8">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-6">
          <div>
            <Wordmark size="sm" />
            <p className="text-white/35 text-sm mt-2 max-w-sm">
              Member intelligence for gyms and personal trainers — know who needs attention, why, and what to do next.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
            <Link href="/gyms#intelligence-loop" className="text-white/50 hover:text-white transition-colors">How It Works</Link>
            <Link href="/trainers" className="text-white/50 hover:text-white transition-colors">Personal Trainers</Link>
            <Link href="/gyms#trust" className="text-white/50 hover:text-white transition-colors">Security</Link>
            <Link href="/privacy" className="text-white/50 hover:text-white transition-colors">Privacy</Link>
            <Link href="/terms" className="text-white/50 hover:text-white transition-colors">Terms</Link>
            <Link href="/login" className="text-white/50 hover:text-white transition-colors">Login</Link>
            <Link
              href={BOOK_DEMO_HREF}
              className="px-4 py-2 rounded-full text-xs font-semibold text-black"
              style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)' }}
            >
              Book a Demo
            </Link>
          </div>
        </div>

        <div className="pt-6 flex flex-col gap-4" style={{ borderTop: '1px solid #141414' }}>
          <p className="text-white/30 text-xs leading-relaxed max-w-3xl">
            Vytal is an AI-assisted platform for gyms and personal trainers, not a medical service. Nothing on this site is
            certified medical, nutritional, or health advice, diagnosis, or treatment. Always consult a
            qualified professional before starting any workout, diet, or supplement programme.
          </p>
          <p className="text-white/20 text-xs">© {new Date().getFullYear()} Vytal. All rights reserved.</p>
        </div>
      </div>
    </footer>
  )
}

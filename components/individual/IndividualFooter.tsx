import Link from 'next/link'
import Wordmark from '@/components/home-story/shared/Wordmark'
import { INDIVIDUAL_COLORS } from './palette'

// Vytal Individual's own footer — deliberately not HomeFooter (Phase 1 audit
// finding: HomeFooter's gym-only tagline "Member intelligence for gyms..."
// and its Book a Demo CTA were rendering, unmodified, at the bottom of this
// page). Same restrained shape and legal-disclaimer intent as HomeFooter,
// written for a person evaluating a personal product, not a gym operator.
export default function IndividualFooter() {
  return (
    <footer style={{ borderTop: `1px solid ${INDIVIDUAL_COLORS.cardBorder}`, background: INDIVIDUAL_COLORS.bg }} className="py-14 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto flex flex-col gap-8">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-6">
          <div>
            <Wordmark size="sm" />
            <p className="text-white/35 text-sm mt-2 max-w-sm">
              Personal fitness intelligence — for you, not your gym.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
            <a href="#pricing" className="text-white/50 hover:text-white transition-colors">Pricing</a>
            <Link href="/privacy" className="text-white/50 hover:text-white transition-colors">Privacy</Link>
            <Link href="/terms" className="text-white/50 hover:text-white transition-colors">Terms</Link>
            <Link href="/individual/login" className="text-white/50 hover:text-white transition-colors">Login</Link>
            <Link href="/gyms" className="text-white/35 hover:text-white/60 transition-colors">For Gyms &amp; Trainers</Link>
          </div>
        </div>

        <div className="pt-6 flex flex-col gap-4" style={{ borderTop: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}>
          <p className="text-white/30 text-xs leading-relaxed max-w-3xl">
            Vytal Individual is an AI-assisted personal fitness platform, not a medical service. Nothing here is
            certified medical, nutritional, or health advice, diagnosis, or treatment. Always consult a qualified
            professional before starting any workout, diet, or supplement programme.
          </p>
          <p className="text-white/20 text-xs">© {new Date().getFullYear()} Vytal. All rights reserved.</p>
        </div>
      </div>
    </footer>
  )
}

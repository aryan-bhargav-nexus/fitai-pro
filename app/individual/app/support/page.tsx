import Link from 'next/link'
import { INDIVIDUAL_COLORS } from '@/components/individual/palette'

// Support — "Who do I ask when something isn't working or isn't clear?"
// (Phase 0.3, Section 4). Real, if minimal: a working contact channel and
// links to the policies that already exist — no fake help-center search or
// ticketing system implied.
export default function IndividualSupportPage() {
  return (
    <div className="max-w-xl">
      <h1 className="font-syne font-black text-2xl md:text-3xl text-white mb-1">Support</h1>
      <p className="text-white/40 text-sm mb-8">Get help, or read the policies that govern your data and account.</p>

      <div className="rounded-2xl overflow-hidden" style={{ background: INDIVIDUAL_COLORS.card, border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}>
        <a href="mailto:support@getvytal.in" className="flex items-center justify-between px-5 py-4" style={{ borderBottom: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}>
          <div>
            <div className="text-white/80 text-sm font-medium">Email support</div>
            <div className="text-white/30 text-xs mt-0.5">support@getvytal.in</div>
          </div>
          <span className="text-white/30 text-xs">→</span>
        </a>
        <Link href="/terms" className="flex items-center justify-between px-5 py-4" style={{ borderBottom: `1px solid ${INDIVIDUAL_COLORS.cardBorder}` }}>
          <div className="text-white/80 text-sm font-medium">Terms of Service</div>
          <span className="text-white/30 text-xs">→</span>
        </Link>
        <Link href="/privacy" className="flex items-center justify-between px-5 py-4">
          <div className="text-white/80 text-sm font-medium">Privacy Policy</div>
          <span className="text-white/30 text-xs">→</span>
        </Link>
      </div>
    </div>
  )
}

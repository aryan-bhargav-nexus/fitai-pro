import Link from 'next/link'
import { resolveBrandTokens } from '@/lib/design/theme'

const tokens = resolveBrandTokens('individual')

// Support — "Who do I ask when something isn't working or isn't clear?"
// (Phase 0.3, Section 4). Real, if minimal: a working contact channel and
// links to the policies that already exist — no fake help-center search or
// ticketing system implied.
export default function IndividualSupportPage() {
  return (
    <div className="max-w-xl">
      <h1 className="font-syne font-black text-2xl md:text-3xl mb-1" style={{ color: tokens.textPrimary }}>Support</h1>
      <p className="text-sm mb-8" style={{ color: tokens.textMuted }}>Get help, or read the policies that govern your data and account.</p>

      <div className="rounded-2xl overflow-hidden" style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}>
        <a href="mailto:support@getvytal.in" className="flex items-center justify-between px-5 py-4" style={{ borderBottom: `1px solid ${tokens.border}` }}>
          <div>
            <div className="text-sm font-medium" style={{ color: tokens.textSecondary }}>Email support</div>
            <div className="text-xs mt-0.5" style={{ color: tokens.textMuted }}>support@getvytal.in</div>
          </div>
          <span className="text-xs" style={{ color: tokens.textMuted }}>→</span>
        </a>
        <Link href="/terms" className="flex items-center justify-between px-5 py-4" style={{ borderBottom: `1px solid ${tokens.border}` }}>
          <div className="text-sm font-medium" style={{ color: tokens.textSecondary }}>Terms of Service</div>
          <span className="text-xs" style={{ color: tokens.textMuted }}>→</span>
        </Link>
        <Link href="/privacy" className="flex items-center justify-between px-5 py-4">
          <div className="text-sm font-medium" style={{ color: tokens.textSecondary }}>Privacy Policy</div>
          <span className="text-xs" style={{ color: tokens.textMuted }}>→</span>
        </Link>
      </div>
    </div>
  )
}

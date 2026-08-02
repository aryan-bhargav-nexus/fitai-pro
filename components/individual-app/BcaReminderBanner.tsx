'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { resolveBrandTokens } from '@/lib/design/theme'

const tokens = resolveBrandTokens('individual')

export type BcaReminderKind = 'never' | 'due'

interface BcaReminderBannerProps {
  kind: BcaReminderKind
  /** null = uncapped; a number = scans left in the current period. */
  remaining: number | null
}

const COPY: Record<BcaReminderKind, { eyebrow: string; title: string; body: string; cta: string }> = {
  never: {
    eyebrow: 'Personalize Vytal even further',
    title: 'Add a Body Composition Analysis',
    body: 'A BCA gives Vytal deeper insight into your body composition, helping improve personalization and progress tracking. Vytal already works fully without one — this just sharpens it.',
    cta: 'Upload BCA',
  },
  due: {
    eyebrow: 'Ready for your next progress check',
    title: "It's been 30 days since your last BCA",
    body: 'Upload an updated Body Composition Analysis to help Vytal understand how your body is changing and improve your progress insights.',
    cta: 'Upload New BCA',
  },
}

// Phase 2 Part 7/8. Dismissal is intentionally session-scoped (sessionStorage,
// not a DB column): it hides for the rest of this browser session and is
// free to reappear on a future login — never persisted as a permanent
// "never show again," and never re-shown repeatedly within the same session
// (checked once on mount, not on every navigation).
export default function BcaReminderBanner({ kind, remaining }: BcaReminderBannerProps) {
  const storageKey = `vytal_individual_bca_reminder_dismissed_${kind}`
  const [dismissed, setDismissed] = useState(true) // default hidden until the session check resolves, avoids a flash

  useEffect(() => {
    try {
      setDismissed(sessionStorage.getItem(storageKey) === '1')
    } catch {
      setDismissed(false)
    }
  }, [storageKey])

  if (dismissed) return null

  const copy = COPY[kind]
  // Entitlement honesty (Part 8): never offer the upload CTA as though
  // another analysis is freely available once the current period's scans
  // are used up — send to Subscription instead, stated plainly.
  const outOfScans = remaining === 0

  const dismiss = () => {
    try { sessionStorage.setItem(storageKey, '1') } catch {}
    setDismissed(true)
  }

  return (
    <div
      className="rounded-2xl p-5 md:p-6 mb-6 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6"
      style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}
    >
      <div className="flex-1">
        <div className="text-[11px] font-bold uppercase tracking-widest mb-1.5" style={{ color: tokens.accentSecondary }}>
          {copy.eyebrow}
        </div>
        <div className="font-semibold text-sm mb-1" style={{ color: tokens.textPrimary }}>{copy.title}</div>
        <p className="text-xs leading-relaxed max-w-md" style={{ color: tokens.textMuted }}>
          {outOfScans
            ? "You've used your available analyses for this period. Upgrade to add another BCA and keep your progress tracking current."
            : copy.body}
        </p>
      </div>
      <div className="flex items-center gap-3 shrink-0">
        <button type="button" onClick={dismiss} className="text-xs transition-colors" style={{ color: tokens.textMuted }}>
          Maybe later
        </button>
        <Link
          href={outOfScans ? '/upgrade' : '/individual/app/bca'}
          className="px-4 py-2.5 rounded-xl font-semibold text-black text-xs whitespace-nowrap"
          style={{ background: tokens.accentGradient }}
        >
          {outOfScans ? 'Upgrade' : copy.cta}
        </Link>
      </div>
    </div>
  )
}

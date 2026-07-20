'use client'

import { useEffect, useState } from 'react'
import PwaWalkthroughModal from './PwaWalkthroughModal'
import { detectPlatform, type Platform } from '@/lib/individual/platformDetect'
import { shouldShowPwaWalkthrough } from '@/lib/individual/pwaWalkthrough'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const LOCAL_KEY = 'vytal_pwa_walkthrough_seen'

interface PwaWalkthroughTriggerProps {
  onboardingComplete: boolean
  /** Phase 6 Part 19 — true once subscription_status is webhook-confirmed 'trialing' or 'active'. */
  entitlementActive: boolean
  /** Imperative replay handle — Settings calls this via a ref-free custom event instead, see ReplayWalkthroughButtons.tsx. */
  forceOpenEventName?: string
}

// Phase 5 Part 9/11/12 — mounted once, high in the Individual app shell.
// Decides whether to show the "Add to Home Screen" walkthrough on this
// visit, listens for the browser's real install prompt where available, and
// records "seen" in both localStorage (instant, unblockable) and the
// database (best-effort — see walkthroughState.ts for why this degrades
// gracefully before the migration is applied). Any failure here — detection,
// network, storage — is swallowed; it must never block the app underneath it.
export default function PwaWalkthroughTrigger({ onboardingComplete, entitlementActive }: PwaWalkthroughTriggerProps) {
  const [open, setOpen] = useState(false)
  const [platform, setPlatform] = useState<Platform>('unknown')
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null)

  useEffect(() => {
    try {
      setPlatform(detectPlatform(navigator.userAgent, navigator.maxTouchPoints))
    } catch {
      setPlatform('unknown')
    }

    const captureInstallPrompt = (e: Event) => {
      e.preventDefault()
      setInstallEvent(e as BeforeInstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', captureInstallPrompt)

    const onReplay = () => setOpen(true)
    window.addEventListener('vytal:replay-pwa-walkthrough', onReplay)

    return () => {
      window.removeEventListener('beforeinstallprompt', captureInstallPrompt)
      window.removeEventListener('vytal:replay-pwa-walkthrough', onReplay)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    async function checkEligibility() {
      let seen = false
      try {
        seen = localStorage.getItem(LOCAL_KEY) === 'true'
      } catch { /* localStorage unavailable — treat as not-yet-seen */ }

      if (!seen) {
        try {
          const res = await fetch('/api/individual/walkthrough')
          if (res.ok) {
            const data = await res.json()
            seen = Boolean(data.pwaWalkthroughSeen)
          }
        } catch { /* network failure — fall back to the local flag only */ }
      }

      if (!cancelled && shouldShowPwaWalkthrough({ onboardingComplete, entitlementActive }, seen)) {
        setOpen(true)
      }
    }
    checkEligibility()
    return () => { cancelled = true }
  }, [onboardingComplete, entitlementActive])

  const close = () => {
    setOpen(false)
    try { localStorage.setItem(LOCAL_KEY, 'true') } catch { /* best effort */ }
    // Lets ProductTourProvider know it's safe to auto-start its own tour —
    // the two walkthroughs currently share the same real-world trigger point
    // (first reach of the app shell), so they're sequenced rather than
    // shown on top of each other.
    window.dispatchEvent(new Event('vytal:pwa-walkthrough-dismissed'))
    fetch('/api/individual/walkthrough', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'pwa', seen: true }),
    }).catch(() => { /* best effort — localStorage already recorded it */ })
  }

  if (!open) return null
  return <PwaWalkthroughModal platform={platform} installPromptEvent={installEvent} onClose={close} />
}

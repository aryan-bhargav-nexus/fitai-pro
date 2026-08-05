'use client'

import { useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Smartphone } from 'lucide-react'
import { resolveBrandTokens } from '@/lib/design/theme'
import { type Platform, usesManualAddToHomeScreenInstructions } from '@/lib/individual/platformDetect'

const tokens = resolveBrandTokens('individual')

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

interface PwaWalkthroughModalProps {
  platform: Platform
  installPromptEvent: BeforeInstallPromptEvent | null
  onClose: () => void
}

const IOS_STEPS = [
  'Tap the Share icon in Safari’s toolbar (the square with an arrow pointing up).',
  'Scroll down and tap "Add to Home Screen."',
  'Tap "Add" in the top right — Vytal now opens like an app, full-screen, from your Home Screen.',
]

const ANDROID_STEPS = [
  'Tap "Install" below, or open your browser menu and choose "Add to Home screen" / "Install app."',
  'Confirm the install when prompted.',
  'Vytal now opens like an app, full-screen, from your Home Screen.',
]

const DESKTOP_STEPS = [
  'Look for an install icon in your browser’s address bar (often a small monitor-with-arrow icon).',
  'Click it and choose "Install."',
  'Vytal now opens in its own window, separate from your browser tabs.',
]

// Phase 5 Part 9 — device-aware "Add to Home Screen" walkthrough. Android
// gets the real native `beforeinstallprompt` flow when the browser makes it
// available; iOS Safari never fires that event, so it always gets the
// manual Share-sheet instructions; desktop gets generic install-icon
// guidance since the exact affordance varies by browser.
export default function PwaWalkthroughModal({ platform, installPromptEvent, onClose }: PwaWalkthroughModalProps) {
  const reduceMotion = useReducedMotion()
  const [installing, setInstalling] = useState(false)

  const manual = usesManualAddToHomeScreenInstructions(platform)
  const steps = platform === 'ios' ? IOS_STEPS : platform === 'android' ? ANDROID_STEPS : DESKTOP_STEPS
  const canNativeInstall = !manual && Boolean(installPromptEvent)

  const handleInstall = async () => {
    if (!installPromptEvent) return
    setInstalling(true)
    try {
      await installPromptEvent.prompt()
      await installPromptEvent.userChoice
    } catch {
      // Ignore — the person can always fall back to manual steps below.
    } finally {
      setInstalling(false)
      onClose()
    }
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.7)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-walkthrough-title"
    >
      <motion.div
        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35 }}
        className="w-full max-w-sm rounded-3xl p-7"
        style={{ background: tokens.surface, border: `1px solid ${tokens.border}` }}
      >
        <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-5" style={{ background: tokens.surfaceSubtle, border: `1px solid ${tokens.border}` }}>
          <Smartphone size={22} style={{ color: tokens.textPrimary }} aria-hidden="true" />
        </div>
        <h2 id="pwa-walkthrough-title" className="font-syne font-black text-xl mb-2" style={{ color: tokens.textPrimary }}>
          Add Vytal to your Home Screen
        </h2>
        <p className="text-sm leading-relaxed mb-5" style={{ color: tokens.textMuted }}>
          Get to your training, nutrition and VYRA in one tap — no browser tabs, no typing in a URL.
        </p>

        <ol className="space-y-2.5 mb-6">
          {steps.map((step, i) => (
            <li key={step} className="flex items-start gap-3 text-sm leading-relaxed" style={{ color: tokens.textSecondary }}>
              <span
                className="w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold text-black shrink-0 mt-0.5"
                style={{ background: tokens.accentGradient }}
              >
                {i + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>

        <div className="flex flex-col gap-2.5">
          {canNativeInstall && (
            <button
              type="button"
              onClick={handleInstall}
              disabled={installing}
              className="w-full py-3 rounded-xl font-semibold text-black text-sm disabled:opacity-60"
              style={{ background: '#F5F5F7' }}
            >
              {installing ? 'Opening install…' : 'Install now'}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="w-full py-3 rounded-xl font-semibold text-sm"
            style={{ background: tokens.surfaceSubtle, color: tokens.textSecondary }}
          >
            {canNativeInstall ? 'Not now' : 'Got it'}
          </button>
        </div>
      </motion.div>
    </div>
  )
}

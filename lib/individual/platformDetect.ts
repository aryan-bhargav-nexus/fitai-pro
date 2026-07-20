// Vytal Individual — Phase 5 Part 9: device-aware "Add to Home Screen"
// instructions. A pure function over a user-agent string (and, for the
// iPadOS-as-desktop-Safari case, touch-point count) so it's fully testable
// without a DOM/browser environment.

export type Platform = 'ios' | 'android' | 'desktop' | 'unknown'

export function detectPlatform(userAgent: string, maxTouchPoints = 0): Platform {
  const ua = userAgent.toLowerCase()
  if (!ua) return 'unknown'

  // iPadOS 13+ Safari reports as "Macintosh" with no "iPad" token, but
  // (unlike a real Mac) exposes multi-touch — the standard sniff for telling
  // the two apart.
  const isIpadOs = ua.includes('macintosh') && maxTouchPoints > 1

  if (ua.includes('iphone') || ua.includes('ipad') || ua.includes('ipod') || isIpadOs) return 'ios'
  if (ua.includes('android')) return 'android'
  if (ua.includes('windows') || ua.includes('macintosh') || ua.includes('linux') || ua.includes('cros')) return 'desktop'
  return 'unknown'
}

// Safari on iOS never fires `beforeinstallprompt` — "Add to Home Screen" is
// a manual Share-sheet action there, so the walkthrough must show written
// steps instead of waiting for a native prompt.
export function usesManualAddToHomeScreenInstructions(platform: Platform): boolean {
  return platform === 'ios'
}

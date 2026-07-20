import { describe, it, expect } from 'vitest'
import { detectPlatform, usesManualAddToHomeScreenInstructions } from '@/lib/individual/platformDetect'

const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15'
const IPAD_LEGACY_UA = 'Mozilla/5.0 (iPad; CPU OS 13_0 like Mac OS X) AppleWebKit/605.1.15'
const IPAD_MODERN_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_6) AppleWebKit/605.1.15' // iPadOS 13+ masquerades as Mac
const ANDROID_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36'
const WINDOWS_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
const MAC_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15'
const LINUX_UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36'

describe('detectPlatform', () => {
  it('detects iPhone as ios', () => {
    expect(detectPlatform(IPHONE_UA)).toBe('ios')
  })

  it('detects a legacy iPad UA as ios', () => {
    expect(detectPlatform(IPAD_LEGACY_UA)).toBe('ios')
  })

  it('detects modern iPadOS (Mac UA + multi-touch) as ios, not desktop', () => {
    expect(detectPlatform(IPAD_MODERN_UA, 5)).toBe('ios')
  })

  it('does not misclassify a real Mac (no multi-touch) as ios', () => {
    expect(detectPlatform(MAC_UA, 0)).toBe('desktop')
  })

  it('detects Android as android', () => {
    expect(detectPlatform(ANDROID_UA)).toBe('android')
  })

  it('detects Windows and Linux as desktop', () => {
    expect(detectPlatform(WINDOWS_UA)).toBe('desktop')
    expect(detectPlatform(LINUX_UA)).toBe('desktop')
  })

  it('returns unknown for an empty user agent rather than guessing', () => {
    expect(detectPlatform('')).toBe('unknown')
  })
})

describe('usesManualAddToHomeScreenInstructions', () => {
  it('is true only for ios — the platform with no beforeinstallprompt event', () => {
    expect(usesManualAddToHomeScreenInstructions('ios')).toBe(true)
    expect(usesManualAddToHomeScreenInstructions('android')).toBe(false)
    expect(usesManualAddToHomeScreenInstructions('desktop')).toBe(false)
    expect(usesManualAddToHomeScreenInstructions('unknown')).toBe(false)
  })
})

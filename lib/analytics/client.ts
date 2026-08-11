'use client'

import posthog from 'posthog-js'
import { POSTHOG_EVENTS, sanitizeProps } from '@/lib/events/posthogRegistry'

// Shared client-side helpers so individual components never call posthog-js
// directly — keeps event names/property shape centralized in one place.

export function trackLogin(properties: Record<string, unknown> = {}) {
  if (!posthog.__loaded) return
  posthog.capture(POSTHOG_EVENTS.Login, sanitizeProps(properties))
}

export function trackSettingsUpdated(properties: Record<string, unknown> = {}) {
  if (!posthog.__loaded) return
  posthog.capture(POSTHOG_EVENTS.SettingsUpdated, sanitizeProps(properties))
}

export function identifyUser(distinctId: string, properties: Record<string, unknown> = {}) {
  if (!posthog.__loaded || !distinctId) return
  posthog.identify(distinctId, sanitizeProps(properties))
}

// Captures Logout, then resets the local identity, then performs the actual
// sign-out navigation — used by every "sign out" trigger across the app
// instead of a bare `window.location.href = '/auth/signout'`.
export function trackLogoutAndRedirect(href = '/auth/signout') {
  if (posthog.__loaded) {
    posthog.capture(POSTHOG_EVENTS.Logout)
    posthog.reset()
  }
  window.location.href = href
}

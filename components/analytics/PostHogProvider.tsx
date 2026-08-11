'use client'

import { useEffect } from 'react'
import posthog from 'posthog-js'

// The single client-side PostHog init. No-ops entirely (renders children,
// does nothing else) if NEXT_PUBLIC_POSTHOG_KEY is unset — safe default for
// local dev/CI. capture_pageview is off deliberately: PageViewTracker sends
// manual $pageview events so naming/properties stay under our control and
// navigations aren't double-counted.
export default function PostHogProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_POSTHOG_KEY
    if (!key || posthog.__loaded) return
    posthog.init(key, {
      api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com',
      capture_pageview: false,
      person_profiles: 'identified_only',
      loaded: (ph) => {
        if (process.env.NODE_ENV === 'development') ph.debug(false)
      },
    })
  }, [])

  return <>{children}</>
}

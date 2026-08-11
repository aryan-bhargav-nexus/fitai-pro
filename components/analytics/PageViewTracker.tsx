'use client'

import { Suspense, useEffect, useRef } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import posthog from 'posthog-js'
import { classifyAudience, classifyFeatureArea } from '@/lib/analytics/routeClassifier'
import { POSTHOG_EVENTS, sanitizeProps } from '@/lib/events/posthogRegistry'

// One $pageview per route change, fired from a single place (root layout) so
// no individual page needs its own tracking call and navigations can't be
// double-counted. Also emits "Feature Viewed" when the route matches a known
// feature area (Section 6 of the brief), keyed off the same classification.
function PageViewTrackerInner() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const lastPath = useRef<string | null>(null)

  useEffect(() => {
    if (!posthog.__loaded || !pathname) return
    const url = searchParams?.toString() ? `${pathname}?${searchParams.toString()}` : pathname
    if (lastPath.current === url) return
    lastPath.current = url

    const audience = classifyAudience(pathname)
    posthog.capture('$pageview', { $current_url: url, ...sanitizeProps({ audience }) })

    const feature = classifyFeatureArea(pathname)
    if (feature) {
      // Progress/Nutrition/Workout have their own named Section 3 events;
      // every other tracked feature area falls back to the generic Section 6
      // "Feature Viewed" — same classification, no separate routing table.
      const namedEvent =
        feature === 'progress' ? POSTHOG_EVENTS.ProgressViewed :
        feature === 'nutrition' ? POSTHOG_EVENTS.NutritionViewed :
        feature === 'workout' ? POSTHOG_EVENTS.WorkoutViewed :
        null
      posthog.capture(
        namedEvent ?? POSTHOG_EVENTS.FeatureViewed,
        sanitizeProps(namedEvent ? { audience } : { feature, audience }),
      )
    }
  }, [pathname, searchParams])

  return null
}

export default function PageViewTracker() {
  return (
    <Suspense fallback={null}>
      <PageViewTrackerInner />
    </Suspense>
  )
}

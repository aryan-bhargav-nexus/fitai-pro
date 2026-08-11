import type { FeatureArea } from '@/lib/events/posthogRegistry'

// Single source of truth for "which feature area does this pathname belong
// to" — used by PageViewTracker's Feature Viewed event and can be reused
// anywhere else a route needs classifying, instead of duplicating
// pathname.startsWith checks per page.
const FEATURE_ROUTE_RULES: Array<{ area: FeatureArea; prefixes: string[] }> = [
  { area: 'plan_review', prefixes: ['/gym-dashboard/plan-review'] },
  { area: 'attention', prefixes: ['/gym-dashboard/attention'] },
  { area: 'member_timeline', prefixes: ['/gym-dashboard/members/'] },
  {
    area: 'attendance',
    prefixes: ['/gym-dashboard/attendance', '/check-in', '/member-dashboard/attendance'],
  },
  {
    area: 'nutrition',
    prefixes: ['/member-dashboard/nutrition', '/individual/app/nutrition'],
  },
  {
    area: 'workout',
    prefixes: [
      '/member-dashboard/workout',
      '/member-dashboard/training',
      '/member-dashboard/history',
      '/individual/app/training',
    ],
  },
  {
    area: 'progress',
    prefixes: ['/member-dashboard/progress', '/individual/app/progress', '/individual/app/bca'],
  },
  { area: 'admin', prefixes: ['/admin'] },
]

export function classifyFeatureArea(pathname: string): FeatureArea | null {
  for (const rule of FEATURE_ROUTE_RULES) {
    if (rule.prefixes.some((prefix) => pathname.startsWith(prefix))) return rule.area
  }
  return null
}

export function classifyAudience(pathname: string): 'gym' | 'individual' | 'marketing' {
  if (pathname.startsWith('/individual')) return 'individual'
  if (
    pathname.startsWith('/gym-dashboard') ||
    pathname.startsWith('/member-dashboard') ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/onboard')
  ) {
    return 'gym'
  }
  return 'marketing'
}

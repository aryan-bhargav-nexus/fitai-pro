import type { Metadata } from 'next'
import HomeStoryExperience from '@/components/home-story/HomeStoryExperience'

export const metadata: Metadata = {
  title: 'Homepage Architecture Preview (Internal)',
  robots: { index: false, follow: false },
}

// Website Phase 10 — this route is now redirected to `/gyms` at the config
// level (next.config.mjs's redirects(), source: '/home-preview',
// destination: '/gyms'), so this file is normally unreachable in production —
// the redirect is evaluated before any page ever renders. It is
// deliberately kept in place, rendering the exact same
// <HomeStoryExperience /> the production homepage now renders, rather than
// deleted: if the redirect is ever removed (e.g. to compare against a
// future in-progress redesign the way this route was originally used
// across Website Phases 1-9), this route still renders something correct
// rather than stale, duplicated JSX.
export default function HomePreviewPage() {
  return <HomeStoryExperience />
}

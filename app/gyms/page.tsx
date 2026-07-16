import type { Metadata } from 'next'
import HomeStoryExperience from '@/components/home-story/HomeStoryExperience'

// Homepage gateway restructure: the full B2B marketing site (previously
// rendered at `/`, unchanged section-for-section) now lives here. The old
// `/gyms` (AudienceLanding gyms page) was relocated to `/gyms-legacy` first
// so nothing was lost. Metadata below is what `/` used to inherit
// implicitly from app/layout.tsx's defaults before those defaults were
// repointed to describe the new gateway homepage instead.
export const metadata: Metadata = {
  title: 'Vytal — Member Intelligence for Gyms',
  description:
    'Vytal helps gyms understand which members need attention, why, and what trainers should do next — while giving every member a personalised workout, nutrition and AI assistant experience.',
  alternates: { canonical: '/gyms' },
  openGraph: {
    type: 'website',
    url: 'https://getvytal.in/gyms',
    siteName: 'Vytal',
    title: 'Vytal — Member Intelligence for Gyms',
    description:
      'Vytal helps gyms understand which members need attention, why, and what trainers should do next — while giving every member a personalised workout, nutrition and AI assistant experience.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Vytal — Member Intelligence for Gyms',
    description:
      'Vytal helps gyms understand which members need attention, why, and what trainers should do next — while giving every member a personalised workout, nutrition and AI assistant experience.',
  },
}

export default function GymsPage() {
  return <HomeStoryExperience />
}

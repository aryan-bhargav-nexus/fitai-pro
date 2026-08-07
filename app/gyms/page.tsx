import type { Metadata } from 'next'
import HomeStoryExperience from '@/components/home-story/HomeStoryExperience'

// Canonical marketing homepage — the full B2B marketing site. `/` is a
// permanent redirect here (the old Gym-vs-Individual gateway chooser was
// removed entirely; there is now exactly one public entry point).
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

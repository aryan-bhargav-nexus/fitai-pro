import type { Metadata } from 'next'
import AudienceLanding from '@/components/audience/AudienceLanding'
import { audiences } from '@/lib/audiences'

// Preserved unchanged from the pre-gateway `/gyms` route (content, copy and
// sections untouched) when the homepage gateway restructure repurposed
// `/gyms` to host the HomeStoryExperience marketing site instead. Kept
// reachable so existing internal links (DemoExperience, Footer,
// AboutContent) and any external links pointing at the old page still
// resolve. Not the canonical gym-keyword target any more — see robots below.
export const metadata: Metadata = {
  title: 'AI Personalization for Gyms',
  description: 'Give every member a personalised workout plan, nutrition guidance and fitness assessment from a body composition report — without adding trainer workload. Book a live demo of Vytal.',
  alternates: { canonical: '/gyms-legacy' },
  robots: { index: false, follow: true },
  openGraph: {
    title: 'Vytal for Gyms — personalize every member',
    description: 'Turn body composition data into personalised member plans at scale. Book a live demo.',
    url: 'https://getvytal.in/gyms-legacy',
  },
}

export default function GymsLegacyPage() {
  return <AudienceLanding audience={audiences.gyms} />
}

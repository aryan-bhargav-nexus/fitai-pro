import type { Metadata } from 'next'
import AudienceLanding from '@/components/audience/AudienceLanding'
import { audiences } from '@/lib/audiences'

export const metadata: Metadata = {
  title: 'AI Personalization for Gyms',
  description: 'Give every member a personalised workout plan, nutrition guidance and fitness assessment from a body composition report — without adding trainer workload. Book a live demo of Vytal.',
  alternates: { canonical: '/gyms' },
  openGraph: {
    title: 'Vytal for Gyms — personalize every member',
    description: 'Turn body composition data into personalised member plans at scale. Book a live demo.',
    url: 'https://getvytal.in/gyms',
  },
}

export default function GymsPage() {
  return <AudienceLanding audience={audiences.gyms} />
}

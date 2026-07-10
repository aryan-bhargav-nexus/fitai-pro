import type { Metadata } from 'next'
import AudienceLanding from '@/components/audience/AudienceLanding'
import { audiences } from '@/lib/audiences'

export const metadata: Metadata = {
  title: 'Your Personal AI Fitness Assistant',
  description: 'Upload a body composition report, set your goal and equipment, and get personalised workout guidance, allergen-safe nutrition and a 24/7 AI assistant.',
  alternates: { canonical: '/individuals' },
  openGraph: {
    title: 'Vytal for Individuals',
    description: 'Personalised workout and nutrition guidance built around your body composition data.',
    url: 'https://getvytal.in/individuals',
  },
}

export default function IndividualsPage() {
  return <AudienceLanding audience={audiences.individuals} />
}

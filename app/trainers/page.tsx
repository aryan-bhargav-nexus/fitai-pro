import type { Metadata } from 'next'
import AudienceLanding from '@/components/audience/AudienceLanding'
import { audiences } from '@/lib/audiences'

export const metadata: Metadata = {
  title: 'AI Programming for Personal Trainers',
  description: 'Give every client an equipment-aware, goal-specific plan with allergen-safe nutrition guidance in seconds. Take on more clients without the extra hours.',
  alternates: { canonical: '/trainers' },
  openGraph: {
    title: 'Vytal for Personal Trainers',
    description: 'Personalised client plans generated in seconds. Take on more clients without the extra hours.',
    url: 'https://getvytal.in/trainers',
  },
}

export default function TrainersPage() {
  return <AudienceLanding audience={audiences.trainers} />
}

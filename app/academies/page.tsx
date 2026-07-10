import type { Metadata } from 'next'
import AudienceLanding from '@/components/audience/AudienceLanding'
import { audiences } from '@/lib/audiences'

export const metadata: Metadata = {
  title: 'AI Personalization for Sports Academies',
  description: 'Sport-specific training, body composition screening and season timelines for every athlete on your roster — from plyometrics to endurance blocks.',
  alternates: { canonical: '/academies' },
  openGraph: {
    title: 'Vytal for Sports Academies',
    description: 'Sport-specific, body-composition-aware guidance for every athlete on your roster.',
    url: 'https://getvytal.in/academies',
  },
}

export default function AcademiesPage() {
  return <AudienceLanding audience={audiences.academies} />
}

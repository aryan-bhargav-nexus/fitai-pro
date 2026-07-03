import type { Metadata } from 'next'
import AudienceLanding from '@/components/audience/AudienceLanding'
import { audiences } from '@/lib/audiences'

export const metadata: Metadata = {
  title: 'FitAI Pro for Sports Academies — sport-specific performance by Nexus Intelligence',
  description: 'Sport-specific training, InBody screening and season timelines for every athlete on your roster. From plyometrics to endurance blocks.',
}

export default function AcademiesPage() {
  return <AudienceLanding audience={audiences.academies} />
}

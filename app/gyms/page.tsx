import type { Metadata } from 'next'
import AudienceLanding from '@/components/audience/AudienceLanding'
import { audiences } from '@/lib/audiences'

export const metadata: Metadata = {
  title: 'FitAI Pro for Gyms — AI member onboarding by Nexus Intelligence',
  description: 'Turn one InBody scan into a personalised workout plan, nutrition guide and trainer assessment in 30 seconds. Built for gyms and studios.',
}

export default function GymsPage() {
  return <AudienceLanding audience={audiences.gyms} />
}

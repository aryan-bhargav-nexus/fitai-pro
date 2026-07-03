import type { Metadata } from 'next'
import AudienceLanding from '@/components/audience/AudienceLanding'
import { audiences } from '@/lib/audiences'

export const metadata: Metadata = {
  title: 'Vytal for Gyms — AI member onboarding',
  description: 'Turn one InBody scan into a personalised workout plan, nutrition guide and trainer assessment in 30 seconds. Built for gyms and studios.',
}

export default function GymsPage() {
  return <AudienceLanding audience={audiences.gyms} />
}

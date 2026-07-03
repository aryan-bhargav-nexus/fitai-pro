import type { Metadata } from 'next'
import AudienceLanding from '@/components/audience/AudienceLanding'
import { audiences } from '@/lib/audiences'

export const metadata: Metadata = {
  title: 'Vytal for You — your personal AI coach',
  description: 'Upload one InBody scan, set your goal and equipment, and get a personalised workout plan, allergen-safe nutrition and a 24/7 AI trainer.',
}

export default function IndividualsPage() {
  return <AudienceLanding audience={audiences.individuals} />
}

import type { Metadata } from 'next'
import AudienceLanding from '@/components/audience/AudienceLanding'
import { audiences } from '@/lib/audiences'

export const metadata: Metadata = {
  title: 'FitAI Pro for Private Trainers — AI programming by Nexus Intelligence',
  description: 'Give every client an equipment-aware, goal-specific plan with allergen-safe nutrition in seconds. Scale your coaching without scaling your hours.',
}

export default function TrainersPage() {
  return <AudienceLanding audience={audiences.trainers} />
}

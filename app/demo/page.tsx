import type { Metadata } from 'next'
import DemoExperience from '@/components/demo/DemoExperience'

export const metadata: Metadata = {
  title: 'Sample Plan — See Vytal in Action',
  description: 'Explore a fictional sample plan: fitness assessment, weekly workout, budget-aware Indian vegetarian nutrition, goal feasibility check and 24/7 AI assistant.',
  alternates: { canonical: '/demo' },
  openGraph: {
    title: 'See a sample Vytal plan',
    description: 'A clearly-labelled sample of the assessment, workout, nutrition and AI assistance Vytal generates.',
    url: 'https://getvytal.in/demo',
  },
}

export default function DemoPage() {
  return <DemoExperience />
}

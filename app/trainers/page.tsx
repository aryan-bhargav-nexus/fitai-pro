import type { Metadata } from 'next'
import HomeNav from '@/components/home-story/navigation/HomeNav'
import HomeFooter from '@/components/home-story/footer/HomeFooter'
import TrainerHero from '@/components/trainers/TrainerHero'
import TrainerProblem from '@/components/trainers/TrainerProblem'
import TrainerCapabilities from '@/components/trainers/TrainerCapabilities'
import TrainerHowItWorks from '@/components/trainers/TrainerHowItWorks'
import TrainerIntelligenceSection from '@/components/trainers/TrainerIntelligenceSection'
import TrainerNotReplace from '@/components/trainers/TrainerNotReplace'
import TrainerClientExperience from '@/components/trainers/TrainerClientExperience'
import TrainerComparison from '@/components/trainers/TrainerComparison'
import TrainerBca from '@/components/trainers/TrainerBca'
import TrainerWhoFor from '@/components/trainers/TrainerWhoFor'
import TrainerPlans from '@/components/trainers/TrainerPlans'
import TrainerFaq from '@/components/trainers/TrainerFaq'
import TrainerFinalCta from '@/components/trainers/TrainerFinalCta'
import EditorialPhotographySection from '@/components/home-story/shared/EditorialPhotographySection'

const TITLE = 'Vytal for Personal Trainers — An Intelligence Layer for Your Coaching Practice'
const DESCRIPTION = 'An intelligence layer for independent personal trainers: personalized client training and nutrition, Trainer Intelligence, progress tracking and BCA intelligence — without replacing the coach.'

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/trainers' },
  openGraph: {
    type: 'website',
    url: 'https://getvytal.in/trainers',
    siteName: 'Vytal',
    title: TITLE,
    description: DESCRIPTION,
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESCRIPTION,
  },
}

// Phase 6.5 — the full commercial landing experience for independent
// Personal Trainers, replacing Phase 5's lighter 3-card version now that all
// three tiers (including Elite) are founder-approved launch plans. Every
// capability claim on this page was checked against the actual Trainer
// product implementation (Phase 6.5 report Section 1) — the Trainer product
// today is the Gym product's dashboard/client-management machinery, relabeled,
// plus real AI-generated training/nutrition and BCA intelligence. VYRA,
// Split A/B Training Intelligence and any other Vytal-Individual-exclusive
// capability are deliberately never claimed here. Self-serve throughout
// (Get Started, never Book a Demo as the primary CTA) — Gyms alone stay
// sales-led.
export default function TrainersPage() {
  return (
    <main style={{ background: '#000' }}>
      <HomeNav />

      <TrainerHero />
      <TrainerProblem />
      <TrainerCapabilities />
      <TrainerHowItWorks />
      <TrainerIntelligenceSection />
      <TrainerNotReplace />
      <EditorialPhotographySection variant="trainer" />
      <TrainerClientExperience />
      <TrainerComparison />
      <TrainerBca />
      <TrainerWhoFor />
      <TrainerPlans />
      <TrainerFaq />
      <TrainerFinalCta />

      <HomeFooter />
    </main>
  )
}

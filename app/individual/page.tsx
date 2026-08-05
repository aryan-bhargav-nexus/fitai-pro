import type { Metadata } from 'next'
import IndividualNav from '@/components/individual/IndividualNav'
import IndividualFooter from '@/components/individual/IndividualFooter'
import Act01Problem from '@/components/individual/marketing/Act01Problem'
import Act02Intro from '@/components/individual/marketing/Act02Intro'
import Act03PersonalIntelligence from '@/components/individual/marketing/Act03PersonalIntelligence'
import Act04Training from '@/components/individual/marketing/Act04Training'
import Act05Nutrition from '@/components/individual/marketing/Act05Nutrition'
import Act06Vyra from '@/components/individual/marketing/Act06Vyra'
import Act07Bca from '@/components/individual/marketing/Act07Bca'
import Act08Adaptation from '@/components/individual/marketing/Act08Adaptation'
import Act09Pricing from '@/components/individual/marketing/Act09Pricing'
import Act10FinalCta from '@/components/individual/marketing/Act10FinalCta'
import { INDIVIDUAL_COLORS } from '@/components/individual/palette'
import EditorialPhotographySection from '@/components/home-story/shared/EditorialPhotographySection'

const TITLE = 'Vytal Individual | Personal Fitness Intelligence, Powered by VYRA'
const DESCRIPTION = 'Training and nutrition plans built around your equipment, goals and body — plus VYRA, your companion throughout, explaining every recommendation and never changing your plan without asking.'
const PAGE_URL = 'https://getvytal.in/individual'

// Phase 5 Part 3 — the full Vytal Individual marketing experience, replacing
// the private-beta waitlist microsite. A 10-Act narrative: Problem -> Vytal
// Individual -> Personal Intelligence -> Training Intelligence -> Nutrition
// Intelligence -> VYRA (major section) -> Optional BCA -> Continuous
// Adaptation -> Plans/Pricing -> Final CTA. Every CTA on this page routes to
// account creation (/individual/signup) — there is no waitlist and no Book
// Demo anywhere in this journey.
export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/individual' },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 },
  },
  openGraph: {
    type: 'website',
    url: PAGE_URL,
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

const structuredData = {
  '@context': 'https://schema.org',
  '@type': 'WebPage',
  name: TITLE,
  description: DESCRIPTION,
  url: PAGE_URL,
  isPartOf: {
    '@type': 'WebSite',
    name: 'Vytal',
    url: 'https://getvytal.in',
  },
}

export default function IndividualPage() {
  return (
    <main style={{ background: INDIVIDUAL_COLORS.bg }}>
      {/* eslint-disable-next-line react/no-danger */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />

      <IndividualNav />

      <Act01Problem />
      <Act02Intro />
      <Act03PersonalIntelligence />
      <Act04Training />
      <Act05Nutrition />
      <EditorialPhotographySection variant="individual" />
      <Act06Vyra />
      <Act07Bca />
      <Act08Adaptation />
      <Act09Pricing />
      <Act10FinalCta />

      <IndividualFooter />
    </main>
  )
}

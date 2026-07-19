import type { Metadata } from 'next'
import IndividualNav from '@/components/individual/IndividualNav'
import IndividualFooter from '@/components/individual/IndividualFooter'
import IndividualHero from '@/components/individual/IndividualHero'
import IndividualFeatureCards from '@/components/individual/IndividualFeatureCards'
import IndividualHowItWorks from '@/components/individual/IndividualHowItWorks'
import IndividualBuiltDifferently from '@/components/individual/IndividualBuiltDifferently'
import IndividualPrivateBeta from '@/components/individual/IndividualPrivateBeta'
import IndividualWaitlistForm from '@/components/individual/IndividualWaitlistForm'
import { INDIVIDUAL_COLORS } from '@/components/individual/palette'

const TITLE = 'Vytal Individual | Private Beta Waitlist'
const DESCRIPTION = 'Join the waitlist for Vytal Individual, the next generation of intelligent personal fitness.'
const PAGE_URL = 'https://getvytal.in/individual'

// A standalone consumer landing experience — separate from the B2B
// marketing site at `/`, which remains the primary product. This page only
// introduces Vytal Individual, communicates the future vision, and collects
// waitlist signups. No login, no pricing, no download, no release dates.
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

      <IndividualHero />
      <IndividualFeatureCards />
      <IndividualHowItWorks />
      <IndividualBuiltDifferently />
      <IndividualPrivateBeta />

      <section id="waitlist" className="w-full py-24 px-4 sm:px-6 scroll-mt-24">
        <div className="max-w-lg mx-auto text-center mb-10">
          <div className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: INDIVIDUAL_COLORS.emerald }}>
            Join the waitlist
          </div>
          <h2 className="font-syne font-black text-3xl sm:text-4xl text-white mb-4">
            Be first to know.
          </h2>
          <p className="text-white/50 text-sm sm:text-base leading-relaxed">
            Tell us a little about yourself and we&rsquo;ll keep you posted as Vytal Individual takes shape.
          </p>
        </div>

        <div className="max-w-lg mx-auto">
          <IndividualWaitlistForm />
        </div>
      </section>

      <IndividualFooter />
    </main>
  )
}

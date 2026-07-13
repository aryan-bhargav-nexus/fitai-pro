import type { Metadata } from 'next'
import HomeNav from '@/components/home-story/navigation/HomeNav'
import HomeFooter from '@/components/home-story/footer/HomeFooter'
import HeroSection from '@/components/home-story/hero/HeroSection'
import ProblemSection from '@/components/home-story/problem/ProblemSection'
import MemberStoryIntro from '@/components/home-story/member/MemberStoryIntro'
import MemberExperienceSection from '@/components/home-story/member/MemberExperienceSection'
import IntelligenceResolutionSection from '@/components/home-story/intelligence/IntelligenceResolutionSection'
import PerspectiveSwitchSection from '@/components/home-story/intelligence/PerspectiveSwitchSection'
import GymOwnerExperienceSection from '@/components/home-story/gym-owner/GymOwnerExperienceSection'
import GreatZoomOutSection from '@/components/home-story/intelligence-loop/GreatZoomOutSection'
import ProductDepthSection from '@/components/home-story/features/ProductDepthSection'
import TrustSection from '@/components/home-story/trust/TrustSection'
import TrainerPositioningSection from '@/components/home-story/trust/TrainerPositioningSection'
import FinalCtaSection from '@/components/home-story/cta/FinalCtaSection'

export const metadata: Metadata = {
  title: 'Homepage Architecture Preview (Internal)',
  robots: { index: false, follow: false },
}

// Internal, unlinked, noindex preview of the NEW homepage's architecture —
// this is NOT the live homepage. app/page.tsx still renders the current,
// production-presentable HomeHub unchanged. Website Phase 9 adds the Final
// CTA (FinalCtaSection below) — the site's complete narrative from Hero
// through conversion is now fully built; no SectionBoundary placeholders
// remain. Every "Book a Demo" CTA across the new site (Hero, HomeNav,
// HomeFooter, Final CTA) now points at the new site's own dedicated
// `/book-demo` route, resolving the Founder-reported issue of new-site CTAs
// sending visitors back into the old landing-page experience — see the
// Phase 9 report's navigation/link audit. This route is also sent with
// `Cache-Control: no-store` (next.config.mjs) so it can never appear stale
// to a returning reviewer — see the Website Phase 3 report's desktop/
// mobile discrepancy investigation. The Great Zoom Out's unresolved visual
// issue (reported by the Founder, investigated with no code-level defect
// found) is explicitly out of scope for this phase — GreatZoomOutSection,
// GymOwnerRecapCard and intelligenceLoop.ts were not opened or modified.
export default function HomePreviewPage() {
  return (
    <main style={{ background: '#000' }}>
      <HomeNav />

      <HeroSection />
      <ProblemSection />
      <TrainerPositioningSection />
      <MemberStoryIntro />
      <MemberExperienceSection />
      <IntelligenceResolutionSection />
      <PerspectiveSwitchSection />
      <GymOwnerExperienceSection />
      <GreatZoomOutSection />
      <ProductDepthSection />
      <TrustSection />
      <FinalCtaSection />

      <HomeFooter />
    </main>
  )
}

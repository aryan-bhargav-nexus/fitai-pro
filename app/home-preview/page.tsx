import type { Metadata } from 'next'
import HomeNav from '@/components/home-story/navigation/HomeNav'
import HomeFooter from '@/components/home-story/footer/HomeFooter'
import SectionBoundary from '@/components/home-story/shared/SectionBoundary'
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

export const metadata: Metadata = {
  title: 'Homepage Architecture Preview (Internal)',
  robots: { index: false, follow: false },
}

// Sections not yet built as real product storytelling — Website Phase 9+.
// 'trust' was the placeholder for exactly what Website Phase 8 now builds
// for real (TrustSection below, the objection-resolution experience) —
// removed from this list since it's no longer a placeholder.
const UPCOMING_SECTIONS = [
  { id: 'cta', label: 'Final CTA — Book a Demo', phase: 'Phase 9' },
]

// Internal, unlinked, noindex preview of the NEW homepage's architecture —
// this is NOT the live homepage. app/page.tsx still renders the current,
// production-presentable HomeHub unchanged. Website Phase 8 adds the Trust
// / objection-resolution experience (human control, explainability, AI
// boundaries, member data controls). The Narrative Reorder Pass then adds
// TrainerPositioningSection directly after the Problem section — a short,
// early resolution of "does Vytal replace my trainers?" so a gym owner
// forms the right impression before the long Member Experience story
// begins, rather than only learning this near the end of the site (see the
// Narrative Reorder report). Everything below TrustSection remains a
// reviewable placeholder for a later phase. This route is also sent with
// `Cache-Control: no-store` (next.config.mjs) so it can never appear stale
// to a returning reviewer — see the Website Phase 3 report's desktop/
// mobile discrepancy investigation. The known "Book a Demo" routing issue
// (leads back into the old production landing page) is intentionally left
// untouched here — that fix belongs to Website Phase 9, per that phase's
// explicit scope.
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

      {UPCOMING_SECTIONS.map(s => (
        <SectionBoundary key={s.id} id={s.id} label={s.label} phase={s.phase} />
      ))}

      <HomeFooter />
    </main>
  )
}

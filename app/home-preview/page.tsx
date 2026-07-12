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

export const metadata: Metadata = {
  title: 'Homepage Architecture Preview (Internal)',
  robots: { index: false, follow: false },
}

// Sections not yet built as real product storytelling — Website Phase 7+.
// 'how-it-works' was the placeholder for exactly what Website Phase 6 now
// builds for real (GreatZoomOutSection below, the complete Vytal
// Intelligence Loop) — removed from this list since it's no longer a
// placeholder.
const UPCOMING_SECTIONS = [
  { id: 'features', label: 'Secondary Features', phase: 'Phase 7' },
  { id: 'trust', label: 'Trust', phase: 'Phase 7' },
  { id: 'cta', label: 'Final CTA — Book a Demo', phase: 'Phase 7' },
]

// Internal, unlinked, noindex preview of the NEW homepage's architecture —
// this is NOT the live homepage. app/page.tsx still renders the current,
// production-presentable HomeHub unchanged. Website Phase 6 adds the Great
// Zoom Out (a scroll-driven pullback from the Gym Owner Experience into the
// complete Vytal Intelligence Loop); everything below it remains a
// reviewable placeholder for a later phase. This route is also sent with
// `Cache-Control: no-store` (next.config.mjs) so it can never appear stale
// to a returning reviewer — see the Website Phase 3 report's desktop/mobile
// discrepancy investigation.
export default function HomePreviewPage() {
  return (
    <main style={{ background: '#000' }}>
      <HomeNav />

      <HeroSection />
      <ProblemSection />
      <MemberStoryIntro />
      <MemberExperienceSection />
      <IntelligenceResolutionSection />
      <PerspectiveSwitchSection />
      <GymOwnerExperienceSection />
      <GreatZoomOutSection />

      {UPCOMING_SECTIONS.map(s => (
        <SectionBoundary key={s.id} id={s.id} label={s.label} phase={s.phase} />
      ))}

      <HomeFooter />
    </main>
  )
}

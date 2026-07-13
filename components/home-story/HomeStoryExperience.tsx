import HomeNav from './navigation/HomeNav'
import HomeFooter from './footer/HomeFooter'
import HeroSection from './hero/HeroSection'
import ProblemSection from './problem/ProblemSection'
import MemberStoryIntro from './member/MemberStoryIntro'
import MemberExperienceSection from './member/MemberExperienceSection'
import IntelligenceResolutionSection from './intelligence/IntelligenceResolutionSection'
import PerspectiveSwitchSection from './intelligence/PerspectiveSwitchSection'
import GymOwnerExperienceSection from './gym-owner/GymOwnerExperienceSection'
import GreatZoomOutSection from './intelligence-loop/GreatZoomOutSection'
import ProductDepthSection from './features/ProductDepthSection'
import TrustSection from './trust/TrustSection'
import TrainerPositioningSection from './trust/TrainerPositioningSection'
import FinalCtaSection from './cta/FinalCtaSection'

// Website Phase 10 — the complete new Vytal website's body, extracted into
// one shared component so the production switch does not require
// duplicating this composition across two route files. `app/page.tsx` (now
// the live production homepage) and `app/home-preview/page.tsx` (now an
// unreachable fallback behind a next.config.mjs redirect to `/`, kept only
// so the internal preview route still renders something correct if that
// redirect is ever removed) both render this exact same component. Every
// section here was built and Founder-approved across Website Phases 1-9 —
// nothing in this file's composition changed as part of the production
// switch, only where it is rendered from.
export default function HomeStoryExperience() {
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

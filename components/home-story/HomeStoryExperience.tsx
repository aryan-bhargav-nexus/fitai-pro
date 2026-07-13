import HomeNav from './navigation/HomeNav'
import HomeFooter from './footer/HomeFooter'
import HeroSection from './hero/HeroSection'
import ProblemSection from './problem/ProblemSection'
import MemberStoryIntro from './member/MemberStoryIntro'
import MemberExperienceSection from './member/MemberExperienceSection'
import IntelligenceResolutionSection from './intelligence/IntelligenceResolutionSection'
import GymOwnerExperienceSection from './gym-owner/GymOwnerExperienceSection'
import WhatChangesSection from './gym-owner/WhatChangesSection'
import GreatZoomOutSection from './intelligence-loop/GreatZoomOutSection'
import ProductDepthSection from './features/ProductDepthSection'
import TrustSection from './trust/TrustSection'
import TrainerPositioningSection from './trust/TrainerPositioningSection'
import FinalCtaSection from './cta/FinalCtaSection'
import ContextualCTA from './shared/ContextualCTA'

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

      {/* CH1 Overview */}
      <HeroSection />
      {/* CH2 Why storing data isn't enough */}
      <ProblemSection />
      {/* CH3 How Vytal works (Arjun) + trainer positioning */}
      <TrainerPositioningSection />
      <ContextualCTA label="See how this could work with your team." />
      <MemberStoryIntro />
      <MemberExperienceSection />
      {/* CH4 Trainer Intelligence — conversion peak */}
      <IntelligenceResolutionSection />
      <ContextualCTA label="See what Vytal could surface for your members." />
      {/* CH5 What changes for your gym + gym-owner view */}
      <WhatChangesSection />
      <GymOwnerExperienceSection />
      <ContextualCTA label="See what this could look like across your gym." />
      {/* CH6 The Vytal system (Great Zoom Out — untouched) */}
      <GreatZoomOutSection />
      {/* CH7 Platform depth + trust */}
      <ProductDepthSection />
      <TrustSection />
      {/* CH8 Book a demo */}
      <FinalCtaSection />

      <HomeFooter />
    </main>
  )
}

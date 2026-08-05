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
import EditorialPhotographySection from './shared/EditorialPhotographySection'
import CredibilityStrip from './shared/CredibilityStrip'

// Website Phase 10 — the complete Gym story's body, extracted into one
// shared component so it does not need duplicating across route files.
// `app/gyms/page.tsx` (the canonical, indexed Gym story) and
// `app/home-preview/page.tsx` (an unreachable fallback behind a
// next.config.mjs redirect to `/`, kept only so the internal preview route
// still renders something correct if that redirect is ever removed) both
// render this exact same component. `app/page.tsx` itself is a separate,
// lighter "choose your journey" gateway (components/gateway/*) that links
// into this — it does NOT render this component directly (see Session 2's
// gateway-repositioning pass, which made the Gym panel there primary
// without inlining the full Gym story onto `/`). Every section here was
// built and Founder-approved across Website Phases 1-9.
export default function HomeStoryExperience() {
  return (
    <main className="bg-background">
      <HomeNav />

      {/* CH1 Overview */}
      <HeroSection />
      {/* Phase 2A — a fast credibility beat where a logo-wall / customer-count
          "Trusted By" strip would normally sit. No fabricated numbers or
          testimonials (matches TrustSection's existing no-fake-evidence
          rule) — three concretely true product facts instead. */}
      <CredibilityStrip />
      <EditorialPhotographySection />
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

import type { Metadata } from 'next'
import HomeNav from '@/components/home-story/navigation/HomeNav'
import HomeFooter from '@/components/home-story/footer/HomeFooter'
import SectionBoundary from '@/components/home-story/shared/SectionBoundary'
import HeroSection from '@/components/home-story/hero/HeroSection'
import ProblemSection from '@/components/home-story/problem/ProblemSection'
import MemberStoryIntro from '@/components/home-story/member/MemberStoryIntro'

export const metadata: Metadata = {
  title: 'Homepage Architecture Preview (Internal)',
  robots: { index: false, follow: false },
}

// Sections not yet built as real product storytelling — Website Phase 3+.
const UPCOMING_SECTIONS = [
  { id: 'member-experience', label: 'Member Experience — BCA, Assessment, Workout, Nutrition, Check-ins', phase: 'Phase 3' },
  { id: 'intelligence-transition', label: 'Intelligence Engine Transition', phase: 'Phase 4' },
  { id: 'perspective-switch', label: 'Perspective Switch', phase: 'Phase 4' },
  { id: 'gym-owner-story', label: 'Gym Owner Story — Trainer Intelligence Feed', phase: 'Phase 5' },
  { id: 'how-it-works', label: 'Complete Intelligence Loop', phase: 'Phase 6' },
  { id: 'features', label: 'Secondary Features', phase: 'Phase 6' },
  { id: 'trust', label: 'Trust', phase: 'Phase 6' },
  { id: 'cta', label: 'Final CTA — Book a Demo', phase: 'Phase 6' },
]

// Internal, unlinked, noindex preview of the NEW homepage's architecture —
// this is NOT the live homepage. app/page.tsx still renders the current,
// production-presentable HomeHub unchanged. Website Phase 2 adds the real
// Hero, Problem, and Member Story Introduction sections; everything below
// them remains a reviewable placeholder for a later phase.
export default function HomePreviewPage() {
  return (
    <main style={{ background: '#000' }}>
      <HomeNav />

      <HeroSection />
      <ProblemSection />
      <MemberStoryIntro />

      {UPCOMING_SECTIONS.map(s => (
        <SectionBoundary key={s.id} id={s.id} label={s.label} phase={s.phase} />
      ))}

      <HomeFooter />
    </main>
  )
}

import type { Metadata } from 'next'
import HomeNav from '@/components/home-story/navigation/HomeNav'
import HomeFooter from '@/components/home-story/footer/HomeFooter'
import SectionBoundary from '@/components/home-story/shared/SectionBoundary'
import { memberStory } from '@/lib/home-story/memberStory'

export const metadata: Metadata = {
  title: 'Homepage Architecture Preview (Internal)',
  robots: { index: false, follow: false },
}

const SECTIONS = [
  { id: 'hero', label: 'Hero — Trainer Intelligence centerpiece', phase: 'Phase 2' },
  { id: 'problem', label: 'The Problem', phase: 'Phase 2' },
  { id: 'member-story', label: `Member Story — ${memberStory.member.name}`, phase: 'Phase 2–3' },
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
// production-presentable HomeHub unchanged (see the Phase 1 report's
// "Migration Strategy Chosen"). This route exists so the navigation,
// footer, and approved section order can be reviewed end-to-end before
// each section is built as real product storytelling in its own phase.
export default function HomePreviewPage() {
  return (
    <main style={{ background: '#000' }}>
      <HomeNav />
      <div className="pt-28 pb-6 px-6 text-center">
        <p className="text-white/30 text-xs uppercase tracking-widest">Internal preview — not linked from production</p>
        <p className="text-white/50 text-sm mt-3 max-w-xl mx-auto">
          Website Phase 1 foundation: navigation, footer, and the approved section order below. Each
          section becomes real product storytelling in its own reviewable phase.
        </p>
      </div>
      {SECTIONS.map(s => (
        <SectionBoundary key={s.id} id={s.id} label={s.label} phase={s.phase} />
      ))}
      <HomeFooter />
    </main>
  )
}

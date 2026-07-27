// Website Phase 7 — typed configuration for the Product Depth Bento's tile
// copy. Centralized so every claim can be reviewed in one place against the
// Phase 7 capability audit (see the Phase 7 report's Sections 3-18) rather
// than scattered across 5 separate component files. Every field below maps
// to a real, currently-deployed capability:
//   - AI Coach          -> components/member/AIChat.tsx + app/api/chat/route.ts
//                          (Phase 3A: lib/vyra/context.ts's shared context
//                          assembler; Phase 3B: lib/gemini.ts's
//                          streamModelText streams the answer via the shared
//                          lib/vyra/stream.ts protocol — no plan-editing
//                          tool-calling exists, and Gym's capability table in
//                          lib/vyra/capabilities.ts explicitly denies every
//                          mutation capability)
//   - Onboarding         -> app/onboard/page.tsx (3-step: profile/goals -> BCA scan -> AI generation)
//   - Check-in History    -> components/gym/MemberCheckinHistory.tsx (staff-facing, last 8 check-ins)
//   - Member Search       -> app/gym-dashboard/GymDashboardClient.tsx's Members tab search input
//   - Data Export         -> app/api/member/export/route.ts + lib/services/dataExport.ts

export type FeatureTier = 'primary' | 'secondary' | 'supporting'

export interface ProductDepthFeature {
  id: string
  tier: FeatureTier
  eyebrow: string
  headline: string
  support: string
}

export const PRODUCT_DEPTH_FEATURES: ProductDepthFeature[] = [
  {
    id: 'ai-coach',
    tier: 'primary',
    eyebrow: 'AI Coach',
    headline: 'Support grounded in the member’s actual Vytal experience.',
    support: 'Every answer references the member’s own plan, body composition and progress — not a generic chatbot.',
  },
  {
    id: 'onboarding',
    tier: 'secondary',
    eyebrow: 'Structured Onboarding',
    headline: 'A guided setup, not a form.',
    support: 'Goals, body composition and preferences flow directly into a personalized plan from day one.',
  },
  {
    id: 'checkin-history',
    tier: 'secondary',
    eyebrow: 'Member History',
    headline: 'Your team can look back anytime.',
    support: 'Every completed check-in stays visible — not just the pattern Vytal flags.',
  },
  {
    id: 'member-search',
    tier: 'supporting',
    eyebrow: 'Instant Search',
    headline: 'Find any member in seconds.',
    support: 'A fast, simple way to jump straight to the member you need.',
  },
  {
    id: 'data-export',
    tier: 'supporting',
    eyebrow: 'Member Data Rights',
    headline: 'A member’s data belongs to them.',
    support: 'Self-service export — members can download their own Vytal data anytime.',
  },
]

import { INDIVIDUAL_COLORS } from '@/components/individual/palette'

// Vytal — shared workout logger color resolution (Phase 2E). The logger
// itself is one component tree (Part 10: "do not fork the component tree
// just to change colours") — only the palette differs per product context.
// GYM_COLORS mirrors the existing, already-shipped Gym member portal
// aesthetic (app/member-dashboard/MemberDashboardClient.tsx's inlined
// black/blue/cyan hex values — #000 background, #111 cards, #1a1a1a
// borders, #3B82F6→#22D3EE gradient) rather than inventing a new look;
// this phase does not redesign either portal (Part 10/20).
export const GYM_COLORS = {
  bg: '#000000',
  card: '#111111',
  cardBorder: '#1a1a1a',
  cardBorderHover: 'rgba(59,130,246,0.35)',
  blue: '#3B82F6',
  emerald: '#22D3EE',
  gradient: 'linear-gradient(135deg, #3B82F6, #22D3EE)',
  textMuted: '#9CA3AF',
  textFaint: 'rgba(255,255,255,0.4)',
} as const

export type WorkoutVisualContext = 'individual' | 'gym'

export function resolveWorkoutColors(context: WorkoutVisualContext) {
  return context === 'gym' ? GYM_COLORS : INDIVIDUAL_COLORS
}

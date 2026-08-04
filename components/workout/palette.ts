import { INDIVIDUAL_COLORS } from '@/components/individual/palette'

// VYTAL Brand Kit v1.0 — shared workout logger color resolution. The logger
// itself is one component tree (Part 10: "do not fork the component tree
// just to change colours") — only the palette differs per product context.
// GYM_COLORS now matches the brand kit's matte-black/graphite scale exactly:
// primary #0E0E10, surface #151618, border #2A2C31, single electric-blue
// accent #3B82F6 (no secondary/gradient — Part 10/20 still applies, this is
// a token-only update, not a redesign of either portal).
export const GYM_COLORS = {
  bg: '#0E0E10',
  card: '#151618',
  cardBorder: '#2A2C31',
  cardBorderHover: 'rgba(59,130,246,0.35)',
  blue: '#3B82F6',
  emerald: '#3B82F6',
  gradient: '#3B82F6',
  textMuted: '#A1A3AD',
  textFaint: 'rgba(245,245,247,0.4)',
} as const

export type WorkoutVisualContext = 'individual' | 'gym'

export function resolveWorkoutColors(context: WorkoutVisualContext) {
  return context === 'gym' ? GYM_COLORS : INDIVIDUAL_COLORS
}

// Vytal Individual's color system — unified onto the single Vytal brand
// accent (brand decision, Phase 5): the shared blue -> cyan gradient,
// matching Gyms/Trainers exactly instead of the earlier deliberately-distinct
// blue->emerald treatment. Export names are unchanged so nothing importing
// this module breaks; `emerald` is kept as a name for backwards
// compatibility but now points at the brand cyan (#22D3EE) rather than a
// separate green accent. `bg` stays a near-black (not pure #000000) rather
// than matching GYM_COLORS.bg exactly — this file is also the shared source
// of truth for the Individual vs Gym *product* dashboards
// (lib/design/memberTokens.ts, components/workout/palette.ts), which rely on
// the two contexts resolving to visibly distinct backgrounds (see
// __tests__/workoutPalette.test.ts, __tests__/uiPrimitives.test.ts) — that
// product-level distinction is out of scope for this marketing pass.
export const INDIVIDUAL_COLORS = {
  bg: '#071018',
  card: '#111827',
  cardBorder: 'rgba(255,255,255,0.08)',
  cardBorderHover: 'rgba(59,130,246,0.35)',
  blue: '#3B82F6',
  emerald: '#22D3EE',
  gradient: 'linear-gradient(135deg, #3B82F6, #22D3EE)',
  textMuted: '#9CA3AF',
  textFaint: '#5B6472',
} as const

export const glassCard = {
  background: 'rgba(17,24,39,0.55)',
  border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}`,
  backdropFilter: 'blur(20px)',
  WebkitBackdropFilter: 'blur(20px)',
} as const

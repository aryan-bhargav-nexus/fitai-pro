// VYTAL Brand Kit v1.0 — Individual's color system unified onto the single
// brand accent. Export names are unchanged so nothing importing this module
// breaks; `emerald` is kept as a name for backwards compatibility but now
// points at the same blue accent rather than a separate hue — there is no
// secondary accent in the brand kit. `bg` still stays slightly distinct
// from GYM_COLORS.bg (per __tests__/workoutPalette.test.ts,
// __tests__/uiPrimitives.test.ts, which assert Individual vs Gym resolve to
// visibly different backgrounds) but both are drawn from the same graphite
// scale now instead of two unrelated palettes.
export const INDIVIDUAL_COLORS = {
  bg: '#0B0C0E',
  card: '#17181B',
  cardBorder: '#2A2C31',
  cardBorderHover: 'rgba(59,130,246,0.35)',
  blue: '#3B82F6',
  emerald: '#3B82F6',
  gradient: '#3B82F6',
  textMuted: '#A1A3AD',
  textFaint: '#6b6e76',
} as const

// Brand kit calls for almost no glassmorphism — solid bordered surface,
// name kept so existing call sites don't need per-file changes.
export const glassCard = {
  background: INDIVIDUAL_COLORS.card,
  border: `1px solid ${INDIVIDUAL_COLORS.cardBorder}`,
} as const

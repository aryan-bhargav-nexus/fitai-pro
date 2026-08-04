// VYTAL Brand Kit v1.0 — Personal Trainers surface, unified with the single
// brand palette used across the whole product (accent.DEFAULT #3B82F6, no
// secondary accent). Kept as its own module so trainers components don't
// need to import Tailwind config directly.
export const TRAINER_COLORS = {
  bg: '#0E0E10',
  card: '#151618',
  cardBorder: '#2A2C31',
  accent: '#3B82F6',
  accentSoft: 'rgba(59,130,246,0.12)',
  gradient: '#3B82F6',
  textMuted: '#A1A3AD',
  textFaint: 'rgba(245,245,247,0.3)',
} as const

// Brand kit calls for almost no glassmorphism — solid bordered surface.
export const glassCard = {
  background: TRAINER_COLORS.card,
  border: `1px solid ${TRAINER_COLORS.cardBorder}`,
} as const

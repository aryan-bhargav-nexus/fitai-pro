// Vytal for Personal Trainers — unified with the single Vytal brand palette
// used across all marketing sites (same accent, gradient, and near-black
// base as the shared Tailwind tokens: accent.DEFAULT #3B82F6, accent.light
// #22D3EE). Kept as its own module so trainers components don't need to
// import Tailwind config directly, but the values now match exactly.
export const TRAINER_COLORS = {
  bg: '#000000',
  card: '#0a0a0a',
  cardBorder: 'rgba(255,255,255,0.08)',
  accent: '#3B82F6',
  accentSoft: 'rgba(59,130,246,0.12)',
  gradient: 'linear-gradient(135deg, #3B82F6, #22D3EE)',
  textMuted: 'rgba(255,255,255,0.5)',
  textFaint: 'rgba(255,255,255,0.3)',
} as const

export const glassCard = {
  background: 'rgba(10,10,10,0.6)',
  border: `1px solid ${TRAINER_COLORS.cardBorder}`,
  backdropFilter: 'blur(20px)',
  WebkitBackdropFilter: 'blur(20px)',
} as const

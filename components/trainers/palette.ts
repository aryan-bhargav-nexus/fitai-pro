// Vytal for Personal Trainers — its own accent, distinct from Vytal
// Individual's blue/emerald and the Gym product's blue/cyan, while staying
// unmistakably Vytal (same near-black base, same font-syne headline system).
// Matches the accent already established in lib/audience-labels.ts (#60A5FA)
// and app/trainers/page.tsx (Phase 5) so nothing about the identity drifts
// between the label system and the marketing page.
export const TRAINER_COLORS = {
  bg: '#000000',
  card: '#0a0a0a',
  cardBorder: 'rgba(255,255,255,0.08)',
  accent: '#60A5FA',
  accentSoft: 'rgba(96,165,250,0.12)',
  gradient: 'linear-gradient(135deg, #60A5FA, #22D3EE)',
  textMuted: 'rgba(255,255,255,0.5)',
  textFaint: 'rgba(255,255,255,0.3)',
} as const

export const glassCard = {
  background: 'rgba(10,10,10,0.6)',
  border: `1px solid ${TRAINER_COLORS.cardBorder}`,
  backdropFilter: 'blur(20px)',
  WebkitBackdropFilter: 'blur(20px)',
} as const
